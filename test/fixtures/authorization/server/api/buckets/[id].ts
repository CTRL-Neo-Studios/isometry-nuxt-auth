import { gate } from "@type32/nuxt-cs-utils/runtime";
import { createError, defineEventHandler, getRouterParam } from "nuxt/server";

const buckets = [
	{ id: "first", editorId: "member", viewerId: "operator" },
	{ id: "second", editorId: "operator", viewerId: "member" },
];
type Bucket = (typeof buckets)[number];

const read = defineAccessPolicy<Bucket>("bucket.read", [
	gate(
		"member",
		({ actor, resource }) => resource.viewerId === actor.id || resource.editorId === actor.id,
	),
]);
const write = defineAccessPolicy<Bucket>("bucket.write", [
	gate("member", ({ actor, resource }) => resource.editorId === actor.id),
]);

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, "id");
	const bucket = buckets.find((item) => item.id === id);
	if (!bucket) throw createError({ status: 404 });
	await requireAccess(event, event.req.method === "GET" ? read : write, bucket);
	return { id: bucket.id };
});
