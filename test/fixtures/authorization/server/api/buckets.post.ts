export default defineEventHandler(async (event) => {
	await requirePermission(event, "buckets.create");
	return { ok: true };
});
