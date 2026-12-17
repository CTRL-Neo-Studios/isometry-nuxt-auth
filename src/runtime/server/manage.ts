import { permissions } from "#isometry/config";
import { requireUserSession } from "#isometry/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "hub:db";
import {
	createError,
	defineEventHandler,
	getRequestHeader,
	readBody,
	useRuntimeConfig,
} from "nuxt/server";
import { z } from "zod";
import { actorFor } from "./authority";

const id = z
	.string()
	.min(1)
	.max(128)
	.regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/);
const userId = z
	.string()
	.min(1)
	.max(255)
	.refine((value) => !value.includes("\0"));
const roleKey = z.strictObject({ id });
const roleFields = roleKey.extend({
	name: z
		.string()
		.trim()
		.min(1)
		.max(128)
		.refine((value) => !value.includes("\0")),
	rank: z.int32().nullable().optional(),
});
const membership = z.strictObject({ userId, roleId: id });
const direct = z.strictObject({ userId, permission: z.enum(permissions) });
const inherited = z.strictObject({ roleId: id, permission: z.enum(permissions) });

function parse<T>(validator: z.ZodType<T>, body: unknown) {
	const result = validator.safeParse(body);
	if (!result.success)
		throw createError({ status: 400, statusText: "Invalid assignment or role" });
	return result.data;
}

function forbidden(): never {
	throw createError({ status: 403, statusText: "Access denied" });
}

async function mutate(
	route: string,
	method: string,
	body: unknown,
	actor: Awaited<ReturnType<typeof actorFor>>,
) {
	const remove = method === "DELETE";
	if (route === "roles") {
		const table = schema.isometryRole;
		if (remove) {
			const { id } = parse(roleKey, body);
			if (actor.hasRole(id)) forbidden();
			return db.delete(table).where(eq(table.id, id)).returning();
		}
		const role = parse(roleFields, body);
		if (actor.hasRole(role.id) || (role.rank != null && actor.meetsRank(role.rank)))
			forbidden();
		if (method === "PATCH") {
			return db
				.update(table)
				.set({ name: role.name, rank: role.rank })
				.where(eq(table.id, role.id))
				.returning();
		}
		return db.insert(table).values(role).onConflictDoNothing().returning();
	}
	if (route === "user-roles") {
		const table = schema.isometryUserRole;
		const row = parse(membership, body);
		if (row.userId === actor.id) forbidden();
		if (remove)
			return db
				.delete(table)
				.where(and(eq(table.userId, row.userId), eq(table.roleId, row.roleId)))
				.returning();
		return db.insert(table).values(row).onConflictDoNothing().returning();
	}
	if (route === "user-permissions") {
		const table = schema.isometryUserPermission;
		const row = parse(direct, body);
		if (row.userId === actor.id) forbidden();
		if (remove)
			return db
				.delete(table)
				.where(and(eq(table.userId, row.userId), eq(table.permission, row.permission)))
				.returning();
		return db.insert(table).values(row).onConflictDoNothing().returning();
	}
	const table = schema.isometryRolePermission;
	const row = parse(inherited, body);
	if (actor.hasRole(row.roleId)) forbidden();
	if (remove)
		return db
			.delete(table)
			.where(and(eq(table.roleId, row.roleId), eq(table.permission, row.permission)))
			.returning();
	return db.insert(table).values(row).onConflictDoNothing().returning();
}

export default defineEventHandler(async (event) => {
	event.res.headers.set("cache-control", "private, no-store");
	const { user } = await requireUserSession(event);
	const config = useRuntimeConfig();
	const { adminUserIds } = config.isometry as { adminUserIds: string[] };
	if (!Array.isArray(adminUserIds) || !adminUserIds.includes(user.id)) forbidden();
	const route = event.url.pathname.split("/").filter(Boolean).at(-1);
	const { method } = event.req;
	if (method === "GET") {
		switch (route) {
			case "roles":
				return db.select().from(schema.isometryRole);
			case "user-roles":
				return db.select().from(schema.isometryUserRole);
			case "user-permissions":
				return db.select().from(schema.isometryUserPermission);
			case "role-permissions":
				return db.select().from(schema.isometryRolePermission);
		}
	}
	if (
		!route ||
		!(method === "POST" || method === "DELETE" || (method === "PATCH" && route === "roles"))
	) {
		throw createError({ status: 405 });
	}
	const site = config.public.siteUrl;
	const origin = typeof site === "string" ? URL.parse(site)?.origin : undefined;
	if (!origin || getRequestHeader(event, "origin") !== origin) forbidden();
	if (getRequestHeader(event, "content-type")?.split(";")[0]?.trim() !== "application/json")
		throw createError({ status: 415 });
	const actor = await actorFor(event);
	const body = await readBody(event);
	const rows = await mutate(route, method, body, actor).catch((error) => {
		const cause = error.cause ?? error;
		const code = cause.extendedCode ?? cause.code;
		if (code === "23503" || code === "SQLITE_CONSTRAINT_FOREIGNKEY")
			throw createError({ status: 400, statusText: "Unknown user or role" });
		if (code === "23505" || code === "SQLITE_CONSTRAINT_UNIQUE")
			throw createError({ status: 409 });
		throw error;
	});
	if (!rows.length) throw createError({ status: method === "POST" ? 409 : 404 });
	return rows[0];
});
