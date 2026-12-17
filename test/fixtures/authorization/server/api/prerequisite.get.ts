import { prerequisite } from "@type32/nuxt-cs-utils/runtime";
import { defineEventHandler } from "nuxt/server";

const policy = defineAccessPolicy<{ ready: boolean }>("publish", [
	prerequisite("private-setup", ({ resource }) => resource.ready),
]);

export default defineEventHandler(async (event) => {
	return { outcome: await checkAccess(event, policy, { ready: false }) };
});
