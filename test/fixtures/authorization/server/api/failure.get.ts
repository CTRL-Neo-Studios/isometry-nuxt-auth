import { gate } from "@type32/nuxt-cs-utils/runtime";
import { defineEventHandler } from "nuxt/server";

const policy = defineAccessPolicy<{ id: string }>("private.policy", [
	gate("private-clause", () => {
		throw new Error("private-lookup-failure");
	}),
]);

export default defineEventHandler(async (event) => {
	await requireAccess(event, policy, { id: "private-resource" });
	return { ok: true };
});
