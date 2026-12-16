import { genericOAuth, type GenericOAuthConfig } from "better-auth/plugins/generic-oauth";
import { decodeJwt } from "jose";

export interface OidcOptions {
	providerId: string;
	issuer: string;
	clientId: string;
	clientSecret: string;
	discoveryUrl?: string;
}

function secureUrl(value: string) {
	const url = URL.parse(value);
	return (
		url?.protocol === "https:" ||
		(url?.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
	);
}

export function oidcOptions(oidc: OidcOptions | undefined, allowSignUp: boolean) {
	if (!oidc) return { plugins: [] };
	const { providerId, issuer, clientId, clientSecret } = oidc;
	if (
		![providerId, issuer, clientId, clientSecret].every(
			(v) => typeof v === "string" && v.trim(),
		)
	) {
		throw new Error("[isometry] OIDC requires providerId, issuer, clientId and clientSecret.");
	}
	if (providerId === "credential" || !/^[\w-]+$/.test(providerId)) {
		throw new Error("[isometry] Invalid or reserved OIDC providerId.");
	}
	const discoveryUrl =
		oidc.discoveryUrl || `${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
	if (!secureUrl(issuer) || !secureUrl(discoveryUrl)) {
		throw new Error(
			"[isometry] OIDC issuer and discoveryUrl require HTTPS except on loopback.",
		);
	}

	const config: GenericOAuthConfig = {
		providerId,
		clientId,
		clientSecret,
		discoveryUrl,
		authentication: "basic",
		scopes: ["openid", "profile", "email"],
		disableSignUp: allowSignUp !== true,
		requireIdTokenVerification: true,
		accountSubject({ tokens, profile }) {
			// Better Auth verifies against discovery, but can also return UserInfo without an ID token.
			if (!tokens.idToken || profile.email_verified !== true || !profile.email?.trim())
				return "";
			const { iss, sub } = decodeJwt(tokens.idToken);
			if (iss !== issuer || typeof sub !== "string" || !sub.trim() || sub !== profile.sub)
				return "";
			return JSON.stringify([iss, sub]);
		},
	};
	return {
		plugins: [genericOAuth({ config: [config] })],
		account: { accountLinking: { disableImplicitLinking: true } },
	};
}
