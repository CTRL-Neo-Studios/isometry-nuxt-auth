import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin } from "better-auth/plugins/admin";

export function administrationOptions(enabled: boolean, adminUserIds: string[]) {
	if (!enabled) return { plugins: [] };

	// Better Auth falls back to role permissions when the ID isn't listed.
	const plugin = admin({ adminUserIds, roles: {} });
	const { listUsers, banUser, unbanUser } = plugin.endpoints;
	// Operators are managed out of band. Even concurrent bans cannot remove the last one.
	const hooks = {
		...plugin.hooks,
		before: [
			{
				matcher: (ctx: { path?: string }) => ctx.path === "/admin/ban-user",
				handler: createAuthMiddleware(async (ctx) => {
					if (adminUserIds.includes(String(ctx.body?.userId)))
						throw new APIError("FORBIDDEN");
				}),
			},
		],
	};
	return { plugins: [{ ...plugin, hooks, endpoints: { listUsers, banUser, unbanUser } }] };
}
