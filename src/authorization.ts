import {
	addServerHandler,
	addServerImports,
	addTemplate,
	createResolver,
	resolveServerVariant,
} from "@nuxt/kit";
import type { Nuxt } from "@nuxt/schema";
import { readPackageJSON } from "pkg-types";
import { grantSchema } from "./grant-schema";

export interface AuthorizationOptions {
	roles?: boolean;
	permissions?: readonly string[] | false;
	policies?: boolean;
}

export async function setupAuthorization(options: AuthorizationOptions, nuxt: Nuxt) {
	const { roles = false, policies = false } = options;
	const permissions = options.permissions === false ? [] : (options.permissions ?? []);
	if (
		typeof roles !== "boolean" ||
		typeof policies !== "boolean" ||
		!Array.isArray(permissions) ||
		new Set(permissions).size !== permissions.length ||
		permissions.some(
			(id) => typeof id !== "string" || !id || id.trim() !== id || id.includes("\0"),
		)
	)
		throw new Error(
			"[isometry] Use boolean roles/policies and unique non-empty permission IDs.",
		);
	// Better Auth types its session helper against the native event on Nitro 2.
	const imports = resolveServerVariant({ nitro2: "#imports", nuxt: "#imports/server" });
	nuxt.options.alias["#isometry/server"] = addTemplate({
		filename: "isometry/server.js",
		write: true,
		getContents: () => `export { requireUserSession } from "${imports}"`,
	}).dst;
	addTemplate({
		filename: "isometry/server.d.ts",
		write: true,
		getContents: () => `import type { RequestEvent } from "nuxt/server"
import type { AppSession, RequireSessionOptions } from "#nuxt-better-auth"
export declare function requireUserSession(event: RequestEvent, options?: RequireSessionOptions): Promise<AppSession>
`,
	});

	const grants = permissions.length > 0;
	if (!roles && !grants && !policies) return;

	const resolver = createResolver(import.meta.url);
	// Production build directories can live under node_modules, outside Nitro's TS transform.
	const ids = JSON.stringify(permissions);
	const config = addTemplate({
		filename: "isometry/features.js",
		write: true,
		getContents: () => `export const roles = ${roles}\nexport const permissions = ${ids}\n`,
	});
	addTemplate({
		filename: "isometry/features.d.ts",
		write: true,
		getContents: () =>
			`export declare const roles: boolean\nexport declare const permissions: readonly ${ids}\n`,
	});
	nuxt.options.alias["#isometry/config"] = config.dst;

	if (policies) {
		const { version } = await readPackageJSON("@type32/nuxt-cs-utils/runtime", {
			url: nuxt.options.rootDir,
		});
		const [major, minor = 0, patch = 0] = (version ?? "").split(".").map(Number);
		if (major !== 2 || !(minor > 2 || (minor === 2 && patch >= 3))) {
			throw new Error(
				"[isometry] Policies require @type32/nuxt-cs-utils ^2.2.3 for fail-closed evaluation.",
			);
		}
		addServerImports(
			["defineAccessPolicy", "checkAccess", "requireAccess"].map((name) => ({
				name,
				from: resolver.resolve("./runtime/server/policies"),
			})),
		);
	}
	if (!roles && !grants) return;

	const db = nuxt.options.runtimeConfig.hub?.db;
	if (
		!db ||
		(db.dialect !== "sqlite" && db.dialect !== "postgresql") ||
		("replicas" in db && Array.isArray(db.replicas) && db.replicas.length)
	) {
		throw new Error("[isometry] Grants require SQLite or PostgreSQL without read replicas.");
	}
	const configDefaults: Record<string, unknown> = nuxt.options.runtimeConfig;
	configDefaults.isometry ??= { adminUserIds: [] };
	const schema = addTemplate({
		filename: "isometry/schema.ts",
		write: true,
		getContents: () => grantSchema(db.dialect, roles, grants),
	});
	nuxt.hook("hub:db:schema:extend", ({ paths }) => {
		paths.push(schema.dst);
	});
	const from = resolver.resolve("./runtime/server/authority");
	if (roles) addServerImports({ name: "requireRole", from });
	if (grants) addServerImports({ name: "requirePermission", from });
	const routes = [];
	if (roles) routes.push("roles", "user-roles");
	if (grants) routes.push("user-permissions");
	if (roles && grants) routes.push("role-permissions");
	for (const route of routes) {
		addServerHandler({
			route: `/api/isometry/${route}`,
			handler: resolver.resolve("./runtime/server/manage"),
		});
	}
}
