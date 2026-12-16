import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import { expect, it, onTestFinished } from "vitest";
import { oidcOptions } from "../src/runtime/oidc";

const origin = "https://app.example";
const callbackURL = `${origin}/done`;
const client = { providerId: "logto", clientId: "app", clientSecret: "secret" };
const profile = { sub: "stable", email: "member@example.com", email_verified: true };

function cookies(response: Response) {
	return response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; ");
}

async function fixture() {
	const { publicKey, privateKey } = await generateKeyPair("ES256");
	const jwk = await exportJWK(publicKey);
	const basic = Buffer.from(`${client.clientId}:${client.clientSecret}`).toString("base64");
	let idToken: string | undefined;
	const server = createServer((req, res) => {
		res.setHeader("Content-Type", "application/json");
		if (req.url === "/keys") return res.end(JSON.stringify({ keys: [jwk] }));
		if (req.url === "/userinfo") return res.end(JSON.stringify(profile));
		if (req.url === "/token" && req.headers.authorization === `Basic ${basic}`) {
			return res.end(JSON.stringify({ access_token: "access", id_token: idToken }));
		}
		const discovery = "/.well-known/openid-configuration";
		if (req.url?.endsWith(discovery)) {
			return res.end(
				JSON.stringify({
					issuer: base + req.url.slice(0, -discovery.length),
					authorization_endpoint: `${base}/authorize`,
					token_endpoint: `${base}/token`,
					userinfo_endpoint: `${base}/userinfo`,
					jwks_uri: `${base}/keys`,
					id_token_signing_alg_values_supported: ["ES256"],
				}),
			);
		}
		res.writeHead(404).end();
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	onTestFinished(() => server[Symbol.asyncDispose]());
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
	const base = `http://127.0.0.1:${address.port}`;
	const database = memoryAdapter({ user: [], session: [], account: [], verification: [] });
	const secret = randomBytes(32).toString("hex");

	return function connect(allowSignUp: boolean, issuer = `${base}/oidc`, discoveryUrl?: string) {
		const auth = betterAuth({
			baseURL: origin,
			secret,
			database,
			logger: { disabled: true },
			emailAndPassword: { enabled: true },
			...oidcOptions({ ...client, issuer, discoveryUrl }, allowSignUp),
		});
		async function authorize(
			claims: JWTPayload | null = {},
			linkCookie?: string,
			key = privateKey,
		) {
			const route = linkCookie === undefined ? "sign-in/social" : "link-social";
			const start = await auth.handler(
				new Request(`${origin}/api/auth/${route}`, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						origin,
						cookie: linkCookie ?? "",
					},
					body: JSON.stringify({
						provider: client.providerId,
						callbackURL,
						requestSignUp: true,
					}),
				}),
			);
			expect(start.status).toBe(200);
			const { searchParams } = new URL((await start.json()).url);
			const nonce = searchParams.get("nonce");
			expect(nonce).toBeTruthy();
			idToken =
				claims === null
					? undefined
					: await new SignJWT({
							...profile,
							iss: issuer,
							aud: client.clientId,
							nonce,
							...claims,
						})
							.setProtectedHeader({ alg: "ES256" })
							.setIssuedAt()
							.setExpirationTime("5m")
							.sign(key);
			const callback = new URL(searchParams.get("redirect_uri")!);
			callback.searchParams.set("code", "authorization-code");
			callback.searchParams.set("state", searchParams.get("state")!);
			const response = await auth.handler(
				new Request(callback, {
					headers: { cookie: [linkCookie, cookies(start)].filter(Boolean).join("; ") },
				}),
			);
			expect(response.status).toBe(302);
			const location = new URL(response.headers.get("location")!);
			const headers = { cookie: cookies(response) };
			const session = await auth.api.getSession({ headers });
			return {
				location: location.href,
				error: location.searchParams.get("error"),
				user: session?.user,
			};
		}
		return { auth, authorize, issuer };
	};
}

it("rejects incomplete settings and insecure remote discovery", () => {
	const issuer = "https://id.example";
	const discoveryUrl = "http://id.example/discovery";
	expect(() => oidcOptions({ ...client, issuer, discoveryUrl }, false)).toThrow("HTTPS");
	for (const field of ["providerId", "issuer", "clientId", "clientSecret"]) {
		const oidc = { ...client, issuer, [field]: " " };
		expect(() => oidcOptions(oidc, false)).toThrow("OIDC requires");
	}
});

it("requires opt-in registration, a verified ID token and a verified email", async () => {
	const connect = await fixture();
	expect((await connect(false).authorize()).error).toBe("signup_disabled");
	const { authorize, issuer } = connect(true);
	const denied = { error: "unable_to_get_user_info", user: undefined };
	const forged = await generateKeyPair("ES256");
	expect(await authorize({}, undefined, forged.privateKey)).toMatchObject(denied);
	for (const claims of [
		null,
		{ aud: "other" },
		{ nonce: "wrong" },
		{ sub: " " },
		{ email_verified: false, emailVerified: true },
	]) {
		expect(await authorize(claims)).toMatchObject(denied);
	}
	const discoveryUrl = `${issuer}/.well-known/openid-configuration`;
	const mismatch = connect(true, "https://other.example", discoveryUrl);
	expect(await mismatch.authorize({ iss: issuer })).toMatchObject(denied);
	expect((await authorize({ email: undefined })).user).toMatchObject({
		email: profile.email,
		emailVerified: true,
	});
});

it("keeps the local ID across email changes and rejects a new subject or issuer using the same email", async () => {
	const connect = await fixture();
	const { authorize, issuer } = connect(true);
	const { user } = await authorize();
	expect(user?.id).toBeTruthy();
	expect((await authorize({ email: "new@example.com" })).user?.id).toBe(user?.id);
	expect((await authorize({ sub: "other" })).error).toBe("account_not_linked");
	expect((await connect(true, `${issuer}/other`).authorize()).error).toBe("account_not_linked");
});

it("links explicitly with signup closed and refuses to transfer the identity to another account", async () => {
	const connect = await fixture();
	const { auth, authorize } = connect(false);
	async function register(email: string) {
		const response = await auth.api.signUpEmail({
			body: { name: "Member", email, password: randomBytes(16).toString("hex") },
			asResponse: true,
		});
		const { user } = await response.json();
		return { id: user.id, cookie: cookies(response) };
	}
	const owner = await register(profile.email);
	const unverified = await authorize({ email_verified: false }, owner.cookie);
	expect(unverified.error).toBe("unable_to_get_user_info");
	expect((await authorize({}, owner.cookie)).location).toBe(callbackURL);
	const email = "second@example.com";
	const other = await register(email);
	const conflict = await authorize({ email }, other.cookie);
	expect(conflict.error).toBe("account_already_linked_to_different_user");
	expect((await authorize({ email })).user?.id).toBe(owner.id);
});
