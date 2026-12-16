export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/isometry-nuxt-auth"],
	compatibilityDate: "2026-06-05",
	hub: { db: "sqlite" },
	isometry: {
		providers: { credentials: true },
		allowSignUp: true,
		administration: true,
		mail: { from: "Isometry Playground <test@example.com>" },
	},
});
