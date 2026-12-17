const issuer = process.env.PLAYGROUND_OIDC_ISSUER;
const clientId = process.env.PLAYGROUND_OIDC_CLIENT_ID;
if (Boolean(issuer) !== Boolean(clientId)) {
	throw new Error("Set both PLAYGROUND_OIDC_ISSUER and PLAYGROUND_OIDC_CLIENT_ID.");
}
const oidc = issuer && clientId ? { providerId: "logto", issuer, clientId } : undefined;

export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/isometry-nuxt-auth"],
	compatibilityDate: "2026-06-05",
	hub: { db: "sqlite" },
	isometry: {
		providers: { credentials: true, oidc },
		allowSignUp: true,
		administration: true,
		roles: true,
		permissions: ["buckets.inspect"],
		policies: true,
		mail: { from: "Isometry Playground <test@example.com>" },
	},
	appConfig: { oidcEnabled: Boolean(oidc) },
});
