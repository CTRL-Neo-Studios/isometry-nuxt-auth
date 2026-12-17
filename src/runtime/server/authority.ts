import { roles, permissions } from "#isometry/config";
import { requireUserSession } from "#isometry/server";
import { eq } from "drizzle-orm";
import { db, schema } from "hub:db";
import { createError, type RequestEvent } from "nuxt/server";

type PermissionId = (typeof permissions)[number];
const known = new Set<string>(permissions);
const requests = new WeakMap<RequestEvent, Promise<Actor>>();

export interface Actor {
	readonly id: string;
	hasRole(id: string): boolean;
	hasPermission(id: PermissionId): boolean;
	meetsRank(rank: number): boolean;
}

async function loadActor(event: RequestEvent): Promise<Actor> {
	const {
		user: { id },
	} = await requireUserSession(event);
	const {
		isometryRole: role,
		isometryUserRole: membership,
		isometryUserPermission: direct,
		isometryRolePermission: inherited,
	} = schema;
	const [memberships, grants] = await Promise.all([
		roles
			? db
					.select({ id: role.id, rank: role.rank })
					.from(membership)
					.innerJoin(role, eq(membership.roleId, role.id))
					.where(eq(membership.userId, id))
			: [],
		known.size
			? db.select({ permission: direct.permission }).from(direct).where(eq(direct.userId, id))
			: [],
	]);
	const allowed = new Set(grants.map((row) => row.permission));
	if (known.size && memberships.length) {
		const rows = await db
			.select({ permission: inherited.permission })
			.from(inherited)
			.innerJoin(membership, eq(membership.roleId, inherited.roleId))
			.where(eq(membership.userId, id));
		for (const row of rows) allowed.add(row.permission);
	}
	return Object.freeze({
		id,
		hasRole: (roleId: string) => memberships.some((row) => row.id === roleId),
		hasPermission: (permission: PermissionId) =>
			known.has(permission) && allowed.has(permission),
		meetsRank: (rank: number) =>
			memberships.some((row) => row.rank !== null && row.rank >= rank),
	});
}

export function actorFor(event: RequestEvent) {
	let actor = requests.get(event);
	if (!actor) {
		actor = loadActor(event);
		requests.set(event, actor);
	}
	return actor;
}

export async function requireRole(event: RequestEvent, id: string, options?: { minimum: boolean }) {
	const actor = await actorFor(event);
	if (actor.hasRole(id)) return;
	if (options?.minimum) {
		const role = schema.isometryRole;
		const [target] = await db.select({ rank: role.rank }).from(role).where(eq(role.id, id));
		if (target?.rank != null && actor.meetsRank(target.rank)) return;
	}
	throw createError({ status: 403, statusText: "Access denied" });
}

export async function requirePermission(event: RequestEvent, permission: PermissionId) {
	if (!(await actorFor(event)).hasPermission(permission)) {
		throw createError({ status: 403, statusText: "Access denied" });
	}
}
