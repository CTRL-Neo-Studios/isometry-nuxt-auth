import { defineEventHandler, getQuery } from "nuxt/server";

export default defineEventHandler(async (event) => {
	await requireRole(event, "viewer", { minimum: getQuery(event).minimum === "1" });
	return { ok: true };
});
