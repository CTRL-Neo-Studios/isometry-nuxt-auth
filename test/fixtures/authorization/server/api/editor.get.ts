import { defineEventHandler } from "nuxt/server";

export default defineEventHandler(async (event) => {
	await requireRole(event, "editor");
	return { ok: true };
});
