import type { user } from "#auth/schema";
import { requireUserSession } from "#isometry/server";
import { defineEventHandler, useRuntimeConfig } from "nuxt/server";

type Profile = Pick<typeof user.$inferSelect, "id" | "email"> & { operator: boolean };

export default defineEventHandler(async (event): Promise<Profile> => {
	const { user } = await requireUserSession(event);
	const { adminUserIds } = useRuntimeConfig().isometry;
	event.res.headers.set("Cache-Control", "private, no-store");
	return { id: user.id, email: user.email, operator: adminUserIds.includes(user.id) };
});
