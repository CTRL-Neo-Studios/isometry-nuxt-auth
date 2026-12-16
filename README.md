# Isometry Auth

`@type32/isometry-nuxt-auth` is a headless Nuxt preset for database-backed email/password sign-in. It installs Nuxt Better Auth after NuxtHub. No separate identity service or handwritten auth config files are required.

## Install

Use Nuxt 4.7.1 or newer in the 4.x series and Node 24.11+ on the 24.x line. In a Nuxt app using Bun:

```sh
bun add @type32/isometry-nuxt-auth @nuxthub/core@0.10.16 better-auth@1.7.29 drizzle-orm @libsql/client
bun add -d auth@1.7.29 drizzle-kit
```

Keep the `auth` schema CLI and `better-auth` at the same exact version. For PostgreSQL install `postgres` instead of `@libsql/client`, set `DATABASE_URL`, and use `hub: { db: { dialect: 'postgresql', driver: 'postgres-js' } }`.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/isometry-nuxt-auth"],
	hub: { db: "sqlite" },
	isometry: {
		providers: { credentials: true },
		allowSignUp: true, // Enable only if anyone should be able to register.
		mail: { from: "Accounts <accounts@example.org>" },
	},
});
```

Public registration is **off by default** for both passwords and new OIDC accounts. Password sign-in requires a verified email even after registration closes. A verification link confirms mailbox access; it neither proves someone is human nor signs them in.

Set `NUXT_APP_SECRET` to a persistent high-entropy value (for example, generate 32 random bytes with `openssl rand -hex 32`). Alternatively set `NUXT_BETTER_AUTH_SECRET` to a dedicated secret; it takes precedence. Keep secrets out of source control and client config. Set `NUXT_PUBLIC_SITE_URL` to the externally visible application origin in production, including the scheme, e.g. `https://app.example.org`.

## Mail, verification and recovery

Set `NUXT_ISOMETRY_SMTP_URL` in the server environment. Use `smtps://user:password@host:465` or `smtp://user:password@host:587` with STARTTLS. URL-encode credentials. For local testing, run a loopback SMTP catcher such as Mailpit and use `smtp://127.0.0.1:1025`; only loopback may use plaintext. Set `mail.from` or `NUXT_ISOMETRY_MAIL_FROM` to your verified sender. Keep the sender and relay configured for resends and recovery even when registration is closed.

- Public password registration without a configured relay and sender fails closed. Run the preset on a persistent Node server: delivery runs asynchronously, not in the request's response. Monitor the SMTP relay for failures. A bounced email leaves the account unverified.
- Register with `client.signUp.email({ email, password, name })`, follow the link, then use `client.signIn.email({ email, password })`. An expired link requires `client.sendVerificationEmail({ email })`. Following a link again never creates a session.
- Use `client.requestPasswordReset({ email, redirectTo })` with a trusted absolute URL in your app. Read `token` from the redirected URL and call `client.resetPassword({ token, newPassword })`. Successful resets revoke existing sessions. Don't log links, tokens or query strings.
- Display the same confirmation for new and existing accounts. Signup allows five requests per minute; resends and reset requests allow three each. Limits use the database. Without a trusted client IP they are shared per endpoint. Behind a private proxy set `isometry.trustedIpHeader` to a header the proxy always **overwrites**, and block direct access to the server.
- Optional: set `isometry.captcha: { provider: "cloudflare-turnstile" }` and `NUXT_ISOMETRY_CAPTCHA_SECRET`. Your UI obtains a fresh widget proof and sends `x-captcha-response` in Better Auth fetch options on signup, verification resend and reset requests. For a self-hosted compatible verifier use `siteVerifyURLOverride` on the CAPTCHA config. Never put the secret in client config.

### First account and upgrades

For a private instance, restrict access to the operator at the network boundary before temporarily enabling registration. Register and verify your account, sign in and note your local user ID. Close registration, restart the app, then allow normal traffic. No first user or email address has implicit administrative rights.

When upgrading from the unverified preset, take the app offline, back up the database, apply migrations and revoke pre-upgrade sessions. Existing unverified users must request verification before signing in again. Review pending accounts before reopening registration; do not blanket-mark them as verified.

### Optional OIDC (Logto example)

```ts
// Set isometry.providers to this object. Enable credentials for local login alongside OIDC.
const providers = {
	credentials: false,
	oidc: {
		providerId: "logto",
		issuer: "https://id.example.org/oidc",
		clientId: "your-client-id",
	},
};
```

Set `NUXT_ISOMETRY_OIDC_CLIENT_SECRET`. Register `https://app.example.org/api/auth/callback/logto` on a Logto Traditional Web app. Use the exact issuer; discovery defaults to `<issuer>/.well-known/openid-configuration`. Only override `discoveryUrl` with a trusted HTTPS endpoint. The provider must support client secret basic authentication and supply a signed ID token, a subject and verified email. Allow new accounts explicitly for the first login.

Call `client.signIn.social({ provider: "logto", callbackURL: "/" })`. To link an existing local account, sign in first and call `client.linkSocial({ provider: "logto", callbackURL: "/" })` with the same verified email. Emails alone never establish a link. Keep `providerId` stable; account identity uses issuer and subject, not the email or an upstream primary key.

### Sessions and administration

Use `client.listSessions()`, `client.revokeSession({ token })`, `client.revokeSessions()` and `useUserSession().signOut()`. Keep revocation tokens out of SSR payloads. A revoked session fails on the next protected request.

For administration enable `isometry.administration: true`, regenerate and apply migrations, then set the private server variable `NUXT_ISOMETRY_ADMIN_USER_IDS` to a JSON array of local IDs. Restart after changing it. Empty means nobody. The packaged client includes `adminClient()` when enabled. Only these admin operations are registered:

```ts
await client.admin.listUsers({ query: { limit: 25 } });
await client.admin.banUser({ userId, banReason: "Suspended" });
await client.admin.unbanUser({ userId });
```

Suspension revokes all sessions; reinstatement requires a new sign-in. Keep administration enabled for enforcement, even with an empty allowlist. Disabling it removes the suspension checks. Never enable cookie session caching if immediate revocation is required.

## Authorization

Each feature is optional. Start with just the line you need:

```ts
isometry: {
  roles: true,
  permissions: ["buckets.create", "buckets.edit"],
  policies: true,
}
```

Roles and permissions require migrations on SQLite or PostgreSQL without read replicas. Policies alone require no tables. Install `@type32/nuxt-cs-utils@^2.2.3` for policies; you don't need to register its Nuxt module. Earlier evaluators can disagree about whether a failed check grants access.

```ts
// Server handlers only; these are independent checks.
await requireRole(event, "editor"); // exact membership
await requireRole(event, "viewer", { minimum: true }); // also accepts equal or higher numeric ranks
await requirePermission(event, "buckets.create"); // direct grant OR a grant from any assigned role
```

Role IDs are dynamic. Permission IDs are declared in config, checked by TypeScript and enforced at runtime. Unknown IDs never grant access. Removing an ID disables existing grants without erasing them. Reusing it restores those grants. Review migrations when disabling features: don't apply generated table drops if you need the data later.

```ts
import { gate } from "@type32/nuxt-cs-utils/runtime";

const write = defineAccessPolicy<{ editorId: string }>("bucket.write", [
	gate("editor", ({ actor, resource }) => resource.editorId === actor.id),
]);
// In a server handler, after loading the bucket from your own database:
await requireAccess(event, write, bucket);
```

The actor comes from the active session and current grants, cached only within the request. Policies can explicitly use `actor.hasRole(id)` and `actor.hasPermission(id)`; neither global grants nor operator IDs override a policy. `checkAccess(event, policy, bucket)` returns `granted`, `denied`, `prerequisite_missing` or `error`. Only `granted` allows access. Use `requireAccess` for enforcement: 401 without a session, 403 on denial or missing prerequisite, 500 on evaluation error. No traces or predicate errors are returned.

### Editing grants

Set `NUXT_ISOMETRY_ADMIN_USER_IDS` to manage grants. This is independent of the optional user administration plugin. No role name grants management access. Operators cannot grant themselves roles or permissions, modify their own roles, or suspend a listed operator. Change the allowlist out of band and restart to rotate operators.

Use a signed-in operator session. `GET` lists rows. Send JSON with `Origin` matching `NUXT_PUBLIC_SITE_URL` for changes. `POST` adds and `DELETE` removes an assignment using the same fields.

| Endpoint                         | Fields                                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/isometry/roles`            | `id`, `name`, optional integer `rank` (or `null` for unranked). `PATCH` with the same fields to edit. `DELETE` with `id` only removes the role and its assignments. |
| `/api/isometry/user-roles`       | `userId`, `roleId`                                                                                                                                                  |
| `/api/isometry/user-permissions` | `userId`, `permission`                                                                                                                                              |
| `/api/isometry/role-permissions` | `roleId`, `permission` (requires both features)                                                                                                                     |

## Database

From the application directory:

```sh
bunx nuxt-db generate --name=auth
bunx nuxt-db migrate
bun run dev
```

Review and commit the generated migrations in `server/db/migrations`. Generate again after changing schema-affecting plugins. Apply pending migrations in the target environment before serving traffic. NuxtHub can also migrate automatically during dev/build; disable those options when deployment handles migrations separately. Use `#auth/schema` for the generated `user` table, not a second user schema.

## Use native Better Auth APIs

In a component, use `useUserSession()` for reactive SSR and browser state, `useSignIn('email')` and `useSignUp('email')` for forms, or `useAuthClient()` in a browser event handler. See [the playground](./playground/app.vue). Page meta controls navigation; enforce authentication on the server:

```ts
// server/api/profile.get.ts
export default defineEventHandler(async (event) => {
	const { user } = await requireUserSession(event);
	return { id: user.id, email: user.email };
});
```

## Override the preset

Do not add `@nuxtjs/better-auth` to `modules` separately. To import its config helpers directly, install `@nuxtjs/better-auth@0.3.19` as an app dependency. For each side independently, explicit `auth.serverConfig` or `auth.clientConfig` wins, then an existing `server/auth.config.ts` or `<srcDir>/auth.config.ts` (including Nuxt layers), then the packaged default. Isometry does not write either file. A custom server config **replaces** the entire preset, including verification, registration, CAPTCHA and admin safeguards.

Use [Nuxt Better Auth configuration](https://better-auth.nuxt.dev/getting-started/configuration) for plugin setup, redirects and custom paths. Add matching client plugins where required. The same server config drives [schema generation](https://better-auth.nuxt.dev/getting-started/schema-generation) and the running handler at `/api/auth/*`.

## Develop this module

Until the evaluator patch is published, check out `client-server-utils` alongside this repository and run `bun install && bun run prepack` there. Run `vp install` here. Copy `.env.example` to `playground/.env`, generate a secret, start a local SMTP catcher and run `vp run dev`. The playground enables registration and administration and uses SQLite. Run `vp run dev:prepare` before `vp run test:types` and `vp test` on a fresh checkout. Tests start their own local SMTP and identity servers.
