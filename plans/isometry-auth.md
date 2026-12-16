# Isometry Auth — first release plan

**Package:** `@type32/isometry-nuxt-auth` · **Nuxt config:** `isometry` · **Status:** phases 1–3 complete

A self-hosted Nuxt app should be able to start with local sign-in and add authorization without changing its identity model. A small app can stop at sessions. A community site can use roles alone. Tessera can combine instance grants with its own bucket memberships. None requires a CTRL account, Logto, an organization model, or a future Isometry ID service.

## What ships

- A headless Nuxt module that sets up `@nuxtjs/better-auth` by default, with NuxtHub and Drizzle for persistence. Keep native Better Auth APIs and custom server/client configs available.
- Local email/password authentication, optional generic OIDC including Logto, database sessions, and opt-in administration.
- Independently selectable roles, named permissions, and contextual policies. Applications own resource data and relationships.
- A working playground demonstrating the complete flows. No shipped pages, UI library dependency, hosted identity service, or Tessera storage code.

## Developer experience

Target for an existing NuxtHub app, after installing the dependencies, configuring a secret, and applying migrations:

```ts
export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/isometry-nuxt-auth"],
	hub: { db: "sqlite" },
	isometry: { providers: { credentials: true } },
});
```

Use `useUserSession()`, `useSignIn()`, `useSignUp()`, `useAuthClient()`, `definePageMeta({ auth: 'user' })`, and `requireUserSession(event)` directly. Do not introduce another session store, prefetch plugin, or set of aliases. Leave `auth` and `/api/auth/*` to Nuxt Better Auth.

Proposed Isometry server APIs, shown independently rather than as mandatory steps for every handler:

```ts
await requireRole(event, "moderator");
await requirePermission(event, "buckets.create");
await requireAccess(event, bucketPolicies.write, bucket);
```

A `require` helper resolves the current active user and throws on failure. A policy receives a server-loaded resource and trusted actor, never an actor supplied by the request body. UI checks are hints; direct API requests must pass the same server checks. Only add APIs where native helpers do not already cover the use case.

## Authorization contract

| Feature           | Works without            | Source of truth                                                                                                                  |
| ----------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Roles             | Permissions or resources | Isometry role definitions and user assignments. Exact membership by default; optional explicit ordering for minimum-role checks. |
| Named permissions | Roles or resources       | App-declared capability IDs. Isometry stores direct user grants and, when enabled, role grants.                                  |
| Resource policies | Roles or named grants    | App-defined checks against app-owned data, such as a bucket membership or document owner.                                        |
| Administration    | Any particular role name | An explicit server-side admin authority. No implicit first registrant or hardcoded `admin` bypass.                               |

- Disabled features must not require unrelated tables, routes, or configuration. Reject incompatible combinations during setup. Never delete stored data just because a feature was disabled.
- The application defines valid actions in code. Operators can edit roles, their grants, and assignments at runtime, not invent executable policies. Type-check static identifiers; validate dynamic role IDs against the database rather than promising compile-time autocomplete for live data.
- Combine direct and role grants by union. Missing or unknown grants deny. A resource policy explicitly decides whether a global capability, relationship, or both are required. No automatic global override.
- Reuse `@type32/nuxt-cs-utils` permission evaluation rather than writing a second engine. Keep predicates separate from stored grants. Preserve `granted`, `denied`, `prerequisite_missing`, and `error`; never expose internal traces or exceptions to untrusted clients.
- Tessera owns bucket membership, storage limits, transactional quota reservations, and S3 credentials. Isometry never creates a generic bucket or resource-membership table.

## Implementation order and acceptance criteria

### 1. Prove the preset works from an installed package

- [x] Replace template package metadata, `myModule` config, logging plugin, and placeholder fixture with the scoped module and a minimal Nuxt consumer.
- [x] Start from the [Nuxt Better Auth quickstart](https://better-auth.nuxt.dev/raw/getting-started.md). Register Nuxt Better Auth once, after NuxtHub. Test its `auth.serverConfig` and `auth.clientConfig` options with packaged defaults before building config generation. Never overwrite application files. Verify custom configs, custom `srcDir`, and a clean packed install outside the workspace.
- [x] Verify the [schema generator](https://better-auth.nuxt.dev/getting-started/schema-generation) sees the same plugins as the running server. Keep the `auth` CLI and `better-auth` versions matched. Generate and apply migrations on SQLite and PostgreSQL; use `#auth/schema` for the generated user table. Do not maintain parallel auth tables.
- [x] Document required dependencies, migration commands, production site URL, and a high-entropy `NUXT_APP_SECRET` on Nuxt 4.6+ or explicit `NUXT_BETTER_AUTH_SECRET`. Validate missing configuration without printing secrets.

**Exit:** A clean app signs in locally, renders the same session on SSR and hydration, and protects an API route without handwritten auth configs. An app with custom configs retains its plugin types. If packaged defaults fail schema discovery, resolve that before designing further APIs.

### 2. Complete the account lifecycle

- [x] Exercise local registration, login, logout, verification and password recovery through Better Auth. Make public registration an explicit operator choice. Document first-account provisioning and mail delivery requirements; don't require a hosted service for local login.
- [x] For public email/password registration, require proof of mailbox control before issuing a session. Use Better Auth's `requireEmailVerification` and `sendVerificationEmail` with an operator-supplied mail transport. Fail closed if delivery is unconfigured. Test malformed addresses, undeliverable mail, sign-in before verification, expired and reused links, and successful verification. Keep test mail local.
- [x] Treat abuse prevention separately: rate-limit registration and verification resends, avoid disclosing existing accounts, and support optional server-verified CAPTCHA without requiring a hosted provider. Mailbox access does not prove a person is human or entitled to join a private installation.
- [x] Add optional [generic OIDC](https://better-auth.com/docs/plugins/generic-oauth) with a Logto example. Keep stable local user IDs. Bind external identities by issuer and subject, never by an email match alone. Test linking and conflicting identities.
- [x] Expose native session listing and individual/all-session revocation. Support user listing, suspension and reinstatement when administration is enabled. Enforce suspension on existing sessions as well as new sign-ins. Keep privileged operations behind explicit server checks, including any underlying plugin routes.

**Exit:** Two independent browsers can sign in. Revoking one leaves the other active; suspension blocks both on their next protected request. Reinstatement does not restore revoked sessions.

### 3. Deliver authorization one feature at a time

- [x] Implement roles-only first, then direct permissions without roles, then combined grants. Add editable role and assignment APIs, uniqueness constraints, and protection against self-escalation and removal of the last administrative authority.
- [x] Add typed policy registration and request-scoped evaluation without requiring either grant feature. Reuse the existing permission engine through its runtime exports; avoid auto-import collisions with `nuxt-cs-utils` and Better Auth.
- [x] Before depending on the evaluator, address two observed behaviors in `client-server-utils`: an `anyOf` branch throwing before another succeeds can produce different check and audit decisions, and failed checks can report the root `allOf` instead of the failing clause. Define consistent error semantics and test nested failures, negation, and missing prerequisites.
- [x] Resolve authority from current server data once per request. Distinguish unauthenticated (401), forbidden (403), and evaluation failures (fail closed). Verify revocation and role changes without requiring a new login.

**Exit:** Fixtures pass for auth-only, roles-only, permissions-only, policies-only, and combined configurations. A user can edit one bucket and only view another. Forging the client state cannot change either decision.

### 4. Validate the consuming developer experience

- [ ] Demonstrate local login, OIDC setup, session revocation, role editing, direct grants and a resource policy in the playground. Show how an app explains a missing prerequisite without exposing an audit trace.
- [ ] Replace starter documentation with the shortest working installation, feature recipes, custom config precedence, migration and recovery instructions. Include a Tessera-style example without changing Tessera.
- [ ] Run `vp check`, `vp test`, `vp run test:types`, and `vp run dev:build` for release readiness. Verify the packed consumer and browser flows, including a direct request to a protected endpoint with no session.

**Release gate:** A developer can remove all authorization options and still have a complete standalone login flow. Enabling one feature does not force them to learn or configure the others.
