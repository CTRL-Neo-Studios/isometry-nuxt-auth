import { gate } from "@type32/nuxt-cs-utils/runtime";

const policy = defineAccessPolicy<{ id: string }>("private.policy", [
	gate("private-clause", () => {
		throw new Error("private-lookup-failure");
	}),
]);

export default defineEventHandler(async (event) => {
	await requireAccess(event, policy, { id: "private-resource" });
	return { ok: true };
});
