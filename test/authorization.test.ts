import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { fetch, setup } from "@nuxt/test-utils/e2e";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const origin = "http://localhost:3000";
const password = randomBytes(16).toString("hex");
const roles = "isometry/roles";
const assignments = "isometry/user-roles";
const direct = "isometry/user-permissions";
const inherited = "isometry/role-permissions";
const editor = { id: "editor", name: "Editor", rank: 1 };
const assignment = { userId: "member", roleId: editor.id };
const userGrant = { userId: "member", permission: "buckets.create" };
const roleGrant = { roleId: editor.id, permission: "buckets.create" };

function client(cookie = "") {
	return async (method: string, path: string, body?: object, error?: number, source = origin) => {
		const response = await fetch(`/api/${path}`, {
			method,
			headers: {
				cookie,
				"content-type": "application/json",
				...(source && { origin: source }),
			},
			body: JSON.stringify(body),
		});
		const label = `${method} ${path}: ${response.status}`;
		if (error) expect(response.status, label).toBe(error);
		else expect(response.ok, label).toBe(true);
		return response;
	};
}

const guest = client();

async function signIn(id: string) {
	const response = await guest("POST", "auth/sign-in/email", {
		email: `${id}@example.com`,
		password,
	});
	const cookie = response.headers
		.getSetCookie()
		.map((value) => value.split(";")[0])
		.join("; ");
	return client(cookie);
}

describe.each(["roles", "permissions", "policies", "combined"])(
	"%s authorization",
	async (mode) => {
		const combined = mode === "combined";
		const useRoles = combined || mode === "roles";
		const usePermissions = combined || mode === "permissions";
		const usePolicies = combined || mode === "policies";
		const dir = await mkdtemp(join(tmpdir(), "isometry-authorization-"));
		const url = `file:${join(dir, "sqlite.db")}`;
		afterAll(() => rm(dir, { recursive: true, force: true }));
		await setup({
			rootDir: fileURLToPath(new URL("./fixtures/authorization", import.meta.url)),
			nuxtConfig: {
				hub: { dir, db: { dialect: "sqlite", driver: "libsql", connection: { url } } },
				isometry: {
					roles: useRoles,
					policies: usePolicies,
					...(!usePermissions && { permissions: false }),
				},
			},
			env: {
				NUXT_PUBLIC_SITE_URL: origin,
				NUXT_BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
				NUXT_ISOMETRY_ADMIN_USER_IDS: JSON.stringify(["operator"]),
			},
		});

		let admin: typeof guest;
		let member: typeof guest;
		beforeAll(async () => {
			// Seed verified credentials with stable IDs, never sessions or authorization grants.
			const hash = await hashPassword(password);
			const db = createClient({ url });
			try {
				// Exercise each standalone feature without unrelated grant tables.
				if (!combined) await db.execute("DROP TABLE isometry_role_permission");
				if (!useRoles)
					await db.executeMultiple(
						"DROP TABLE isometry_user_role; DROP TABLE isometry_role;",
					);
				if (!usePermissions) await db.execute("DROP TABLE isometry_user_permission");
				for (const id of ["member", "operator"]) {
					await db.batch([
						{
							sql: "INSERT INTO user (id, name, email, emailVerified, role) VALUES (?, ?, ?, 1, 'user')",
							args: [id, id, `${id}@example.com`],
						},
						{
							sql: `INSERT INTO account (id, accountId, providerId, userId, password, updatedAt)
                  VALUES (?, ?, 'credential', ?, ?, ?)`,
							args: [id, id, id, hash, Date.now()],
						},
					]);
				}
			} finally {
				db.close();
			}
			admin = await signIn("operator");
			member = await signIn("member");
		});

		it.runIf(!combined)("only exposes the configured feature", async () => {
			await admin("GET", inherited, undefined, 404);
			if (!useRoles) await admin("GET", roles, undefined, 404);
			if (!usePermissions) await admin("GET", direct, undefined, 404);
			if (useRoles) {
				await admin("POST", roles, editor);
				await member("GET", "editor", undefined, 403);
				await admin("POST", assignments, assignment);
				await member("GET", "editor");
			}
			if (usePermissions) {
				await member("POST", "buckets", {}, 403);
				await admin("POST", direct, userGrant);
				await member("POST", "buckets", {});
			}
		});

		it.runIf(combined)(
			"requires a session, administrative authority and a trusted mutation origin",
			async () => {
				await guest("GET", roles, undefined, 401);
				await guest("POST", roles, editor, 401);
				await guest("GET", "editor", undefined, 401);
				await guest("POST", "buckets", {}, 401);
				await member("GET", roles, undefined, 403);
				await member("POST", roles, editor, 403);
				await admin("POST", roles, editor, 403, "");
				await admin("POST", roles, editor, 403, "https://untrusted.example");
				await admin("POST", direct, { ...userGrant, permission: "buckets.delete" }, 400);
				await admin("POST", direct, { ...userGrant, userId: "operator" }, 403);
				await admin("POST", assignments, { ...assignment, userId: "operator" }, 403);
				await admin("POST", assignments, { ...assignment, roleId: "unknown" }, 400);
				expect(await (await admin("GET", roles)).json()).toEqual([]);
			},
		);

		it.runIf(combined)(
			"applies role edits, direct and inherited grants, and revocations on the same session",
			async () => {
				await admin("POST", roles, editor);
				await admin("POST", roles, editor, 409);
				const renamed = { ...editor, name: "Bucket editor", rank: 2 };
				await admin("PATCH", roles, renamed);
				expect(await (await admin("GET", roles)).json()).toMatchObject([renamed]);

				await member("POST", assignments, assignment, 403);
				await member("POST", direct, userGrant, 403);
				await member("GET", "editor", undefined, 403);
				await member("POST", "buckets", {}, 403);
				await admin("POST", assignments, assignment);
				await admin("POST", assignments, assignment, 409);
				await member("GET", "editor");
				await admin("POST", roles, { id: "viewer", name: "Viewer", rank: 1 });
				await member("GET", "viewer", undefined, 403);
				await member("GET", "viewer?minimum=1");
				await admin("DELETE", roles, { id: "viewer" });
				await member("GET", "viewer?minimum=1", undefined, 403);
				await member("POST", inherited, roleGrant, 403);
				await member("POST", "buckets", {}, 403);

				await admin("POST", inherited, roleGrant);
				await admin("POST", inherited, roleGrant, 409);
				await member("POST", "buckets", {});
				await admin("DELETE", assignments, assignment);
				await member("GET", "editor", undefined, 403);
				await member("POST", "buckets", {}, 403);
				await admin("POST", direct, userGrant);
				await admin("POST", direct, userGrant, 409);
				await member("POST", "buckets", {});
				await admin("POST", assignments, assignment);
				await admin("DELETE", inherited, roleGrant);
				await member("POST", "buckets", {});
				await admin("DELETE", direct, userGrant);
				await member("POST", "buckets", {}, 403);

				await admin("POST", inherited, roleGrant);
				await admin("DELETE", roles, { id: editor.id });
				await member("GET", "editor", undefined, 403);
				await member("POST", "buckets", {}, 403);
				expect(await (await admin("GET", roles)).json()).toEqual([]);
			},
		);

		it.runIf(usePolicies)(
			"uses server-owned bucket membership even with global grants or a forged actor",
			async () => {
				const forged = { actor: { id: "operator" }, resource: { editorId: "member" } };
				await guest("PATCH", "buckets/second", forged, 401);
				await member("GET", "buckets/first");
				await member("PATCH", "buckets/first", {});
				await member("GET", "buckets/second");
				await member("PATCH", "buckets/second", {}, 403);
				const edit = { ...userGrant, permission: "buckets.edit" };
				if (combined) await admin("POST", direct, edit);
				await member("PATCH", "buckets/second", forged, 403);
				await admin("PATCH", "buckets/second", {});
				await admin("PATCH", "buckets/first", {}, 403);
				if (combined) await admin("DELETE", direct, edit);
			},
		);

		it.runIf(usePolicies)("fails closed without leaking policy internals", async () => {
			expect(await (await member("GET", "prerequisite")).json()).toEqual({
				outcome: "prerequisite_missing",
			});
			const response = await member("GET", "failure", undefined, 500);
			expect(await response.text()).not.toMatch(/private[.-]|"trace"|"clause"/);
		});
	},
);
