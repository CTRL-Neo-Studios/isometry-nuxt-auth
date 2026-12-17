# Isometry Auth

`@type32/isometry-nuxt-auth` is a headless Nuxt preset for database-backed email/password sign-in. It installs Nuxt Better Auth after NuxtHub. No separate identity service or handwritten auth config files are required.

## Quick start

Use Nuxt 4.7.1+ (4.x) and Node 24.11+ (24.x). Isometry is not published yet. [Build the tarball](#develop-this-module) and install it from your Nuxt app:

```sh
bun add ./type32-isometry-nuxt-auth-0.1.0.tgz @nuxthub/core@0.10.16 better-auth@1.7.29 drizzle-orm@0.45.4 @libsql/client
bun add -d auth@1.7.29 drizzle-kit
```

Keep `auth` and `better-auth` at the same exact version. This example enables registration to let you create the first account. Keep a private installation off the public network during setup.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/isometry-nuxt-auth"],
	hub: { db: "sqlite" },
	isometry: {
		allowSignUp: true,
	},
});
```

Copy [`.env.example`](./.env.example) to your app’s `.env`. Fill `NUXT_APP_SECRET` with the output of `openssl rand -hex 32` and start Mailpit on `127.0.0.1:1025`, or configure your SMTP relay and sender. Then run:

```sh
bunx nuxt-db generate --name=auth
bunx nuxt-db migrate
bun run dev
```

In a component, get `const client = useAuthClient()` during setup. From browser event handlers call `client.signUp.email({ name, email, password })`, follow the email link, then call `client.signIn.email({ email, password })`. Check each result’s `error`. Use `useUserSession()` for SSR and browser state. See [the working form](./playground/app.vue).

Protect APIs separately from page navigation:

```ts
// server/api/profile.get.ts
import { requireUserSession } from "#isometry/server";
import { defineEventHandler } from "nuxt/server";

export default defineEventHandler(async (event) => {
	const { user } = await requireUserSession(event);
	return { id: user.id, email: user.email };
});
```

For a login-only app with existing verified users, remove the whole `isometry` block. Keep the modules, database, secret and site URL. Keep mail configured for password recovery. No evaluator, role tables or operator accounts are required.

Public registration is **off by default** for both passwords and new OIDC accounts. Password sign-in requires a verified email even after registration closes. A verification link confirms mailbox access; it neither proves someone is human nor signs them in.

Set `NUXT_APP_SECRET` to a persistent high-entropy value (for example, generate 32 random bytes with `openssl rand -hex 32`). Alternatively set `NUXT_BETTER_AUTH_SECRET` to a dedicated secret; it takes precedence. Keep secrets out of source control and client config. Set `NUXT_PUBLIC_SITE_URL` to the externally visible application origin in production, including the scheme, e.g. `https://app.example.org`.

## Mail, verification and recovery

Configure the relay in the private server environment. Replace any previous SMTP URL with these fields:

```dotenv
NUXT_ISOMETRY_SMTP_HOST=smtp.example.com
NUXT_ISOMETRY_SMTP_PORT=587
NUXT_ISOMETRY_SMTP_SECURE=false
NUXT_ISOMETRY_SMTP_USER=accounts@example.com
NUXT_ISOMETRY_SMTP_PASSWORD=
NUXT_ISOMETRY_MAIL_FROM="Isometry <accounts@example.com>"
```

Supply the username and password as-is, without URL encoding. Leave both blank for an unauthenticated relay. Use `false` for STARTTLS (default port 587) or `true` for implicit TLS (default port 465). Only loopback may use plaintext, for example Mailpit at `127.0.0.1` on port `1025` with `false`. Set `mail.from` or `NUXT_ISOMETRY_MAIL_FROM` to your verified sender. Keep mail configured for resends and password recovery after closing registration.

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

Roles and permissions require migrations on SQLite or PostgreSQL without read replicas. Policies alone require no tables. For policies install `@type32/nuxt-cs-utils` ^2.2.3, currently from the [local tarball](#develop-this-module). You don't need to register its Nuxt module. Version 2.2.2 can disagree about whether a failed check grants access.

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

### Tessera-style resource check

The [playground bucket endpoint](./playground/server/api/buckets/[id].get.ts) uses two server-owned examples. In a storage app, look up the bucket by route ID, then check membership by **local user ID**. This example requires both an active editor relationship and a global `buckets.edit` grant. The bucket, membership data and storage operations belong to the app.

```ts
import { gate, prerequisite } from "@type32/nuxt-cs-utils/runtime";

type Bucket = { archived: boolean; editorIds: readonly string[] };
const edit = defineAccessPolicy<Bucket>("bucket.edit", [
	gate(
		"active editor",
		({ actor, resource }) => !resource.archived && resource.editorIds.includes(actor.id),
	),
	prerequisite("editing enabled", ({ actor }) => actor.hasPermission("buckets.edit")),
]);

// In the handler, after loading the bucket, before writing:
await requireAccess(event, edit, bucket);
```

On a 403 with `data.outcome === "prerequisite_missing"`, show “Ask an operator for buckets.edit, directly or through a role.” Use a generic denial for non-members. Keep checks in this order so non-members aren't prompted to request an unrelated grant. Never accept the actor or membership list from request JSON.

## Migrations and recovery

For PostgreSQL install `postgres` instead of `@libsql/client`, set `DATABASE_URL`, and use `hub: { db: { dialect: "postgresql", driver: "postgres-js" } }`. Use `#auth/schema` for the generated user table.

- Back up the database before enabling or removing features. Run `bunx nuxt-db generate --name=access` in the app after changing schema-affecting options. Review and commit the migration and metadata in `server/db/migrations`. Apply with `bunx nuxt-db migrate` before serving traffic. Changing a role, grant, or permission ID alone doesn't need a migration.
- NuxtHub also applies migrations during dev/build by default. Set `applyMigrationsDuringDev` and `applyMigrationsDuringBuild` to `false` in `hub.db` when deploying separately. If a migration fails, stop writes, restore the backup and matching build, and correct the migration before retrying.
- Lost operator access? Verify the owner's identity out of band. Find the active, verified account's local `user.id`, correct `NUXT_ISOMETRY_ADMIN_USER_IDS` and restart every replica. Use password recovery or a previously linked identity for login. A role named `admin` cannot recover operator access.
- If a signing secret was exposed, rotate it on all replicas, revoke database sessions and require fresh sign-in. If only a user password was lost, use the email reset flow instead of rotating the site secret.

## Override the preset

Do not add `@nuxtjs/better-auth` to `modules` separately. To import its config helpers directly, install `@nuxtjs/better-auth@0.3.19` as an app dependency. For each side independently, explicit `auth.serverConfig` or `auth.clientConfig` wins, then an existing `server/auth.config.ts` or `<srcDir>/auth.config.ts` (including Nuxt layers), then the packaged default. Isometry does not write either file. A custom server config **replaces** the entire preset, including verification, registration, CAPTCHA and admin safeguards.

Use [Nuxt Better Auth configuration](https://better-auth.nuxt.dev/getting-started/configuration) for plugin setup, redirects and custom paths. Add matching client plugins where required. The same server config drives [schema generation](https://better-auth.nuxt.dev/getting-started/schema-generation) and the running handler at `/api/auth/*`.

## Develop this module

Check out `client-server-utils` 2.2.3 alongside `isometry-nuxt-auth`. From the Isometry root:

```sh
(cd ../client-server-utils && bun install && bun pm pack)
vp install
vp run dev:prepare
bun pm pack
```

Copy `type32-isometry-nuxt-auth-0.1.0.tgz` to the consuming app. For policies also copy `../client-server-utils/type32-nuxt-cs-utils-2.2.3.tgz` and run `bun add ./type32-nuxt-cs-utils-2.2.3.tgz` there.

### Try the playground

1. Copy `.env.example` to `playground/.env`, set a random secret, start Mailpit and run `vp run dev`. Open the exact `NUXT_PUBLIC_SITE_URL` origin. The playground uses SQLite with committed migrations. Don't expose its open registration publicly.
2. Register and verify two accounts. Copy the first account's ID from **Account**, set `NUXT_ISOMETRY_ADMIN_USER_IDS='["that-local-id"]'` and restart. Sign in to separate browser profiles as operator and member.
3. As the member, **Inspect studio** shows the missing permission. As operator, grant `buckets.inspect` directly, then retry as the member without signing in again. Revoke it. Create a role, edit its display name, grant the permission to the role and assign the member. **Inspect archive** remains denied. Remove the assignment to revoke access.
4. Sign the member in on a second browser. Use **View active sessions** to revoke that session. Its next request to `/api/profile` should return 401. **Sign out everywhere** also ends the current session.
5. For OIDC, register `/api/auth/callback/logto` under the playground origin. Set `PLAYGROUND_OIDC_ISSUER` and `PLAYGROUND_OIDC_CLIENT_ID` before starting dev or building, and `NUXT_ISOMETRY_OIDC_CLIENT_SECRET` on the server. Use **Link OIDC account** while signed in, or **Continue with OIDC** for standalone sign-in.

Run `vp check`, `vp test`, `vp run test:types` and `vp run dev:build` before release. Tests start their own local mail and identity servers.
