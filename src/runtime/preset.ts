import type { BetterAuthOptions } from "better-auth";
import { captcha } from "better-auth/plugins/captcha";
import { administrationOptions } from "./administration";
import { createMailer } from "./mail";
import { oidcOptions, type OidcOptions } from "./oidc";

export interface PresetConfig {
	credentials: boolean;
	allowSignUp: boolean;
	smtpUrl: string;
	mailFrom: string;
	administration: boolean;
	adminUserIds: string[];
	trustedIpHeader: string;
	captcha?: { provider: "cloudflare-turnstile"; siteVerifyURLOverride?: string };
	captchaSecret: string;
	oidc?: Omit<OidcOptions, "clientSecret">;
	oidcClientSecret: string;
}

export function preset(config: PresetConfig, schemaOnly = false) {
	// Nuxt Better Auth calls the factory with db: null while generating migrations, before runtime secrets exist.
	const signUp = config.allowSignUp === true;
	const mail =
		!schemaOnly && config.credentials && (signUp || config.smtpUrl)
			? createMailer(config.smtpUrl, config.mailFrom)
			: undefined;
	if (
		!Array.isArray(config.adminUserIds) ||
		!config.adminUserIds.every((id) => typeof id === "string" && id)
	) {
		throw new Error(
			"[isometry] NUXT_ISOMETRY_ADMIN_USER_IDS must be a JSON array of local user IDs.",
		);
	}
	const administration = administrationOptions(
		config.administration === true,
		config.adminUserIds,
	);
	const oidc = oidcOptions(
		!schemaOnly && config.oidc
			? { ...config.oidc, clientSecret: config.oidcClientSecret }
			: undefined,
		signUp,
	);
	if (!schemaOnly && config.captcha && !config.captchaSecret) {
		throw new Error("[isometry] Set NUXT_ISOMETRY_CAPTCHA_SECRET before enabling CAPTCHA.");
	}
	const challenge = config.captcha
		? captcha({
				...config.captcha,
				secretKey: config.captchaSecret,
				endpoints: [
					"/sign-up/email",
					"/send-verification-email",
					"/request-password-reset",
				],
			})
		: undefined;

	return {
		account: oidc.account,
		plugins: [...administration.plugins, ...oidc.plugins, ...(challenge ? [challenge] : [])],
		emailAndPassword: {
			enabled: config.credentials,
			disableSignUp: !signUp,
			requireEmailVerification: true,
			// Admin's user-create hook sets this role, but duplicate registrations skip that hook.
			customSyntheticUser: config.administration
				? ({ coreFields, id }) => ({ ...coreFields, role: "user", id })
				: undefined,
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: mail
				? async ({ user, url }) => mail(user.email, "Reset your password", url)
				: undefined,
		},
		emailVerification: {
			autoSignInAfterVerification: false,
			sendVerificationEmail: mail
				? async ({ user, url }) => mail(user.email, "Verify your email", url)
				: undefined,
		},
		advanced: {
			ipAddress: { ipAddressHeaders: config.trustedIpHeader ? [config.trustedIpHeader] : [] },
		},
		rateLimit: {
			enabled: true,
			storage: "database",
			customRules: {
				"/sign-up/email": { window: 60, max: 5 },
				"/send-verification-email": { window: 60, max: 3 },
			},
		},
	} satisfies BetterAuthOptions;
}
