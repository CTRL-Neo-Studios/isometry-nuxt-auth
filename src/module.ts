import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	createResolver,
	defineNuxtModule,
	findPath,
	getLayerDirectories,
	hasNuxtModule,
	installModule,
} from "@nuxt/kit";
import type { BetterAuthModuleOptions } from "@nuxtjs/better-auth";
import { setupAuthorization, type AuthorizationOptions } from "./authorization";
import type { OidcOptions } from "./runtime/oidc";
import type { PresetConfig } from "./runtime/preset";

export interface ModuleOptions extends AuthorizationOptions {
	providers?: {
		credentials?: boolean;
		oidc?: Omit<OidcOptions, "clientSecret">;
	};
	/** Accept new users. Password registration requires SMTP and mailbox verification. */
	allowSignUp?: boolean;
	mail?: { from: string };
	captcha?: PresetConfig["captcha"];
	/** Only trust a header overwritten by your reverse proxy. */
	trustedIpHeader?: string;
	administration?: boolean;
}

export default defineNuxtModule<ModuleOptions>({
	meta: {
		name: "@type32/isometry-nuxt-auth",
		configKey: "isometry",
		compatibility: { nuxt: ">=4.7.1" },
	},
	async setup(options, nuxt) {
		const db = nuxt.options.runtimeConfig.hub?.db;
		if (!db) {
			throw new Error(
				"[isometry] Register @nuxthub/core before Isometry and configure hub.db.",
			);
		}

		// Nitro cannot trace libSQL's dynamically selected native binding.
		if (db.driver === "libsql" && db.connection.url?.startsWith("file:")) {
			const app = createRequire(join(nuxt.options.rootDir, "package.json"));
			const client = createRequire(app.resolve("@libsql/client"));
			const libsql = createRequire(client.resolve("libsql"));
			const { currentTarget } = libsql("@neon-rs/load") as { currentTarget: () => string };
			const binding = libsql.resolve(`@libsql/${currentTarget()}`);
			const externals = (nuxt.options.nitro.externals ??= {});
			(externals.traceInclude ??= []).push(binding);
		}

		const auth: BetterAuthModuleOptions | false = (nuxt.options.auth ??= {});
		if (!auth || auth.clientOnly) {
			throw new Error("[isometry] A server-side Better Auth configuration is required.");
		}

		// Set paths before Better Auth's onInstall hook can scaffold application files.
		const resolver = createResolver(import.meta.url);
		const layers = getLayerDirectories(nuxt);
		const extensions = [".ts", ".js", ".mts", ".cts", ".mjs", ".cjs"];
		let presetAdmin = false;
		for (const dir of ["server", "app"] as const) {
			const key = dir === "server" ? "serverConfig" : "clientConfig";
			if (auth[key]) continue;
			const paths = layers.map((layer) => `${layer[dir]}auth.config`);
			if (await findPath(paths, { extensions })) continue;

			if (dir === "server") {
				const credentials = options.providers?.credentials ?? true;
				const oidc = options.providers?.oidc;
				if (!credentials && !oidc) {
					throw new Error(
						"[isometry] Configure OIDC or a custom server config before disabling credentials.",
					);
				}
				presetAdmin = options.administration ?? false;
				nuxt.options.runtimeConfig.isometry = {
					credentials,
					allowSignUp: options.allowSignUp ?? false,
					mailFrom: options.mail?.from ?? "",
					smtpHost: "",
					smtpPort: "",
					smtpSecure: false,
					smtpUser: "",
					smtpPassword: "",
					administration: presetAdmin,
					adminUserIds: [],
					trustedIpHeader: options.trustedIpHeader ?? "",
					captcha: options.captcha,
					captchaSecret: "",
					oidc,
					oidcClientSecret: "",
				} satisfies PresetConfig;
			}
			const config = key === "clientConfig" && presetAdmin ? "adminClientConfig" : key;
			auth[key] = resolver.resolve(`./runtime/${config}`);
		}

		if (!hasNuxtModule("@nuxtjs/better-auth", nuxt)) {
			await installModule(fileURLToPath(import.meta.resolve("@nuxtjs/better-auth")));
		}
		await setupAuthorization(options, nuxt);
	},
});
