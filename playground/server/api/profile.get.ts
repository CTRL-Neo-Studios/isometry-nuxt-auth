import type { user } from "#auth/schema";

type Profile = Pick<typeof user.$inferSelect, "id" | "email">;

export default defineEventHandler(async (event): Promise<Profile> => {
	const { user } = await requireUserSession(event);
	return { id: user.id, email: user.email };
});
