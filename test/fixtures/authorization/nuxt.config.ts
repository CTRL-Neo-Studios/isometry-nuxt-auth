import { defineNuxtConfig } from "nuxt/config";

export default defineNuxtConfig({
	modules: ["@nuxthub/core", "@type32/nuxt-cs-utils", "@type32/isometry-nuxt-auth"],
	compatibilityDate: "2026-06-05",
	hub: { db: "sqlite" },
	pages: true,
	isometry: {
		administration: true,
		roles: true,
		permissions: ["buckets.create", "buckets.edit"],
		policies: true,
	},
});
