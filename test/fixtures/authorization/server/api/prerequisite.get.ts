import { prerequisite } from "@type32/nuxt-cs-utils/runtime";

const policy = defineAccessPolicy<{ ready: boolean }>("publish", [
	prerequisite("private-setup", ({ resource }) => resource.ready),
]);

export default defineEventHandler(async (event) => {
	return { outcome: await checkAccess(event, policy, { ready: false }) };
});
