import { gate, prerequisite } from "@type32/nuxt-cs-utils/runtime";
import { createError, defineEventHandler, getRouterParam } from "nuxt/server";

// The app owns these example records. A grant doesn't unlock archived buckets.
const buckets = [
	{ id: "studio", archived: false, limitGiB: 50, versioning: true },
	{ id: "archive", archived: true, limitGiB: 250, versioning: false },
];
const inspect = defineAccessPolicy<(typeof buckets)[number]>("bucket.inspect", [
	gate("active", ({ resource }) => !resource.archived),
	prerequisite("inspection grant", ({ actor }) => actor.hasPermission("buckets.inspect")),
]);

export default defineEventHandler(async (event) => {
	event.res.headers.set("Cache-Control", "private, no-store");
	const id = getRouterParam(event, "id");
	const bucket = buckets.find((row) => row.id === id);
	if (!bucket) throw createError({ status: 404 });
	await requireAccess(event, inspect, bucket);
	return bucket;
});
