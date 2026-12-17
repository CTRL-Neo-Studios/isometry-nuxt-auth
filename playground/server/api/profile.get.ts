import type { user } from "#auth/schema";

type Profile = Pick<typeof user.$inferSelect, "id" | "email"> & { operator: boolean };

export default defineEventHandler(async (event): Promise<Profile> => {
	const { user } = await requireUserSession(event);
	const { adminUserIds } = useRuntimeConfig(event).isometry;
	setHeader(event, "Cache-Control", "private, no-store");
	return { id: user.id, email: user.email, operator: adminUserIds.includes(user.id) };
});
