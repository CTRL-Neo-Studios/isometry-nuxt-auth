import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetch, setup } from "@nuxt/test-utils/e2e";
import { SignJWT } from "jose";
import { SMTPServer } from "smtp-server";
import { afterAll, describe, expect, it, vi } from "vitest";

const origin = "http://localhost:3000";
const secret = randomBytes(32).toString("hex");
const password = randomBytes(16).toString("hex");
const email = "member@example.com";
const credentials = { email, password };

function post(path: string, data: object, ip = "192.0.2.1", cookie = "") {
	return fetch(`/api/auth/${path}`, {
		method: "POST",
		headers: { "content-type": "application/json", origin, "x-real-ip": ip, cookie },
		body: JSON.stringify(data),
	});
}

function cookies(response: Response) {
	return response.headers
		.getSetCookie()
		.map((value) => value.split(";")[0])
		.join("; ");
}

describe("local credentials", async () => {
	const dir = await mkdtemp(join(tmpdir(), "isometry-test-"));
	const messages: string[] = [];
	let rejected = false;
	const smtpUser = "relay@example.com";
	const smtpPassword = `raw%2F:@/${password}`;
	const smtp = new SMTPServer({
		disabledCommands: ["STARTTLS"],
		allowInsecureAuth: true,
		onAuth(auth, _session, done) {
			if (auth.username !== smtpUser || auth.password !== smtpPassword) {
				return done(new Error("Incorrect credentials"));
			}
			done(null, { user: auth.username });
		},
		hideSTARTTLS: true,
		disableReverseLookup: true,
		onRcptTo(address, _session, done) {
			if (address.address === "missing@example.com") {
				rejected = true;
				done(new Error("Mailbox unavailable"));
			} else done();
		},
		onData(stream, _session, done) {
			let message = "";
			stream.on("data", (chunk: Buffer) => {
				message += chunk.toString();
			});
			stream.on("end", () => {
				messages.push(message.replaceAll("=\r\n", "").replaceAll("=3D", "="));
				done();
			});
		},
	});
	smtp.listen(0, "127.0.0.1");
	await once(smtp.server, "listening");
	afterAll(async () => {
		const closed = once(smtp.server, "close");
		smtp.close();
		await closed;
		await rm(dir, { recursive: true, force: true });
	});
	const address = smtp.server.address();
	if (!address || typeof address === "string") throw new Error("SMTP server failed to bind");
	await setup({
		rootDir: fileURLToPath(new URL("../playground", import.meta.url)),
		nuxtConfig: { hub: { dir }, isometry: { trustedIpHeader: "x-real-ip" } },
		env: {
			NUXT_PUBLIC_SITE_URL: origin,
			NUXT_BETTER_AUTH_SECRET: secret,
			NUXT_ISOMETRY_SMTP_HOST: "127.0.0.1",
			NUXT_ISOMETRY_SMTP_PORT: String(address.port),
			NUXT_ISOMETRY_SMTP_SECURE: "false",
			NUXT_ISOMETRY_SMTP_USER: smtpUser,
			NUXT_ISOMETRY_SMTP_PASSWORD: smtpPassword,
		},
	});

	async function link(path: string) {
		const prefix = `${origin}/api/auth/${path}`;
		return vi.waitFor(
			() => {
				const target = messages
					.flatMap((message) => message.split(/\s+/))
					.find((part) => part.startsWith(prefix));
				if (!target) throw new Error(`Missing ${path} email`);
				return new URL(target);
			},
			{ timeout: 3000 },
		);
	}

	it("requires mailbox control, handles duplicate registration and restores a verified session on SSR", async () => {
		expect((await fetch("/api/profile")).status).toBe(401);
		expect((await fetch("/api/buckets/studio")).status).toBe(401);
		const body = { ...credentials, name: "Member" };
		const signup = await post("sign-up/email", body);
		expect(signup.status).toBe(200);
		expect(cookies(signup)).toBe("");
		const created = await signup.json();
		expect(created).toMatchObject({ token: null, user: { emailVerified: false } });
		const duplicate = await post("sign-up/email", body);
		expect(duplicate.status).toBe(signup.status);
		const synthetic = await duplicate.json();
		expect(synthetic).toEqual({
			...created,
			user: {
				...created.user,
				id: expect.any(String),
				createdAt: expect.any(String),
				updatedAt: expect.any(String),
			},
		});
		expect(synthetic.user.id).not.toBe(created.user.id);
		expect((await post("sign-in/email", credentials)).status).toBe(403);

		const expired = await new SignJWT({ email, userId: created.user.id })
			.setProtectedHeader({ alg: "HS256" })
			.setExpirationTime(1)
			.sign(new TextEncoder().encode(secret));
		const invalid = await fetch(`/api/auth/verify-email?token=${expired}`);
		expect(await invalid.json()).toMatchObject({ code: "TOKEN_EXPIRED" });
		const verification = await link("verify-email");
		const path = verification.pathname + verification.search;
		for (const attempt of [1, 2]) {
			const response = await fetch(path, { redirect: "manual" });
			expect(response.headers.get("location"), `verification ${attempt}`).toBe("/");
			expect(cookies(response)).toBe("");
		}
		const signin = await post("sign-in/email", credentials);
		expect(signin.status).toBe(200);
		const cookie = cookies(signin);
		const headers = { cookie };
		const profile = await fetch("/api/profile", { headers });
		expect(await profile.json()).toMatchObject({ email, operator: false });
		for (const [bucket, outcome] of [
			["studio", "prerequisite_missing"],
			["archive", "denied"],
		]) {
			const response = await fetch(`/api/buckets/${bucket}`, { headers });
			expect(response.status).toBe(403);
			expect((await response.json()).data).toEqual({ outcome });
		}
		expect(await (await fetch("/", { headers })).text()).toContain(`Signed in as ${email}`);
		expect((await fetch("/api/auth/admin/list-users", { headers })).status).toBe(403);
		expect((await post("sign-out", {}, undefined, cookie)).ok).toBe(true);
		expect((await fetch("/api/profile", { headers })).status).toBe(401);

		const oldSession = cookies(await post("sign-in/email", credentials));
		const recovery = await post("request-password-reset", { email, redirectTo: origin });
		const unknown = await post("request-password-reset", {
			email: "unknown@example.com",
			redirectTo: origin,
		});
		expect(await recovery.json()).toEqual(await unknown.json());
		const reset = await link("reset-password/");
		const redirect = await fetch(reset.pathname + reset.search, { redirect: "manual" });
		const token = new URL(redirect.headers.get("location")!).searchParams.get("token");
		const newPassword = randomBytes(16).toString("hex");
		expect((await post("reset-password", { token, newPassword })).ok).toBe(true);
		expect((await post("reset-password", { token, newPassword })).status).toBe(400);
		expect((await fetch("/api/profile", { headers: { cookie: oldSession } })).status).toBe(401);
		expect((await post("sign-in/email", credentials, "192.0.2.2")).status).toBe(401);
		expect(
			(await post("sign-in/email", { email, password: newPassword }, "192.0.2.2")).ok,
		).toBe(true);
	}, 15000);

	it("rejects bad syntax, withholds access on SMTP rejection and limits signup and resend", async () => {
		const ip = "192.0.2.3";
		const body = { name: "Missing", email: "missing@example.com", password };
		expect((await post("sign-up/email", { ...body, email: "invalid" }, ip)).status).toBe(400);
		const pending = await post("sign-up/email", body, ip);
		expect(pending.status).toBe(200);
		expect(cookies(pending)).toBe("");
		await vi.waitFor(() => expect(rejected).toBe(true));
		expect((await post("sign-in/email", body, ip)).status).toBe(403);
		for (let i = 0; i < 3; i++) {
			expect((await post("sign-up/email", { ...body, email: "invalid" }, ip)).status).toBe(
				400,
			);
			const resend = await post(
				"send-verification-email",
				{ email: i ? body.email : "unknown@example.com" },
				ip,
			);
			expect(await resend.json()).toEqual({ status: true });
		}
		expect((await post("sign-up/email", body, ip)).status).toBe(429);
		expect((await post("send-verification-email", { email: body.email }, ip)).status).toBe(429);
	}, 10000);
});
