import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { expect, it, onTestFinished } from "vitest";
import { preset, type PresetConfig } from "../src/runtime/preset";

const config: PresetConfig = {
	allowSignUp: false,
	credentials: true,
	smtpHost: "",
	smtpPort: "",
	smtpSecure: false,
	smtpUser: "",
	smtpPassword: "",
	mailFrom: "test@example.com",
	captchaSecret: "",
	oidcClientSecret: "",
	administration: false,
	adminUserIds: [],
	trustedIpHeader: "",
};
const origin = "https://app.example";

function createAuth(options: PresetConfig) {
	return betterAuth({
		...preset(options),
		baseURL: origin,
		logger: { disabled: true },
		secret: randomUUID(),
		database: memoryAdapter({
			user: [],
			account: [],
			session: [],
			verification: [],
			rateLimit: [],
		}),
	});
}

it("blocks registration by default and fails closed on missing or invalid mail settings", async () => {
	const auth = createAuth(config);
	await expect(
		auth.api.signUpEmail({
			body: { name: "Member", email: "member@example.com", password: randomUUID() },
		}),
	).rejects.toMatchObject({ body: { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" } });
	expect(() => preset({ ...config, allowSignUp: true })).toThrow("NUXT_ISOMETRY_SMTP_HOST");
	const relay = { ...config, smtpHost: "mail.example.com" };
	expect(() => preset({ ...relay, smtpHost: "https://example.com" })).toThrow("SMTP_HOST");
	expect(() => preset({ ...relay, mailFrom: "" })).toThrow("MAIL_FROM");
	for (const smtpPort of [0, 65536, 25.5, "invalid"]) {
		expect(() => preset({ ...relay, smtpPort })).toThrow("SMTP_PORT");
	}
	expect(() => preset({ ...relay, smtpUser: "user" })).toThrow("SMTP_PASSWORD");
	expect(() => preset({ ...relay, smtpPassword: "password" })).toThrow("SMTP_USER");
	expect(preset(relay).emailAndPassword.sendResetPassword).toBeTypeOf("function");
});

it("requires server-side CAPTCHA approval on anonymous mail endpoints", async () => {
	const secret = randomUUID();
	const proof = randomUUID();
	const verifier = createServer(async (req, res) => {
		const body = (await json(req)) as { secret: string; response: string };
		res.setHeader("content-type", "application/json");
		res.end(JSON.stringify({ success: body.secret === secret && body.response === proof }));
	});
	verifier.listen(0, "127.0.0.1");
	await once(verifier, "listening");
	onTestFinished(() => verifier[Symbol.asyncDispose]());
	const address = verifier.address();
	if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
	const captcha = {
		provider: "cloudflare-turnstile" as const,
		siteVerifyURLOverride: `http://127.0.0.1:${address.port}`,
	};
	expect(() => preset({ ...config, captcha })).toThrow("NUXT_ISOMETRY_CAPTCHA_SECRET");
	const auth = createAuth({
		...config,
		allowSignUp: true,
		smtpHost: "localhost",
		smtpPort: 1025,
		captcha,
		captchaSecret: secret,
	});
	function request(path: string, token = "") {
		return auth.handler(
			new Request(`${origin}/api/auth/${path}`, {
				method: "POST",
				headers: {
					origin,
					"content-type": "application/json",
					"x-captcha-response": token,
				},
				body: JSON.stringify({ email: "unknown@example.com" }),
			}),
		);
	}
	for (const path of ["sign-up/email", "send-verification-email", "request-password-reset"]) {
		expect((await request(path)).status).toBe(400);
		expect((await request(path, "invalid")).status).toBe(403);
	}
	expect((await request("request-password-reset", proof)).status).toBe(200);
});
