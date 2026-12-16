import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { describe, expect, it } from "vitest";
import { administrationOptions } from "../src/runtime/administration";

const baseURL = "http://localhost:3000";
const member = { name: "Member", email: "member@example.com", password: "member-password" };

function options() {
	return {
		baseURL,
		secret: randomBytes(32).toString("hex"),
		database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
		emailAndPassword: { enabled: true },
	};
}

function cookies({ headers }: { headers: Headers }) {
	return {
		cookie: headers
			.getSetCookie()
			.map((value) => value.split(";")[0])
			.join("; "),
	};
}

describe("database sessions", () => {
	it("allows individual and all-session revocation without enabling administration", async () => {
		const auth = betterAuth({ ...options(), ...administrationOptions(false, []) });
		const first = cookies(await auth.api.signUpEmail({ body: member, returnHeaders: true }));
		const signIn = () => auth.api.signInEmail({ body: member, returnHeaders: true });
		const second = await signIn();
		const headers = cookies(second);
		const list = new Request(`${baseURL}/api/auth/admin/list-users`, { headers });
		expect((await auth.handler(list)).status).toBe(404);
		expect(await auth.api.listSessions({ headers: first })).toHaveLength(2);

		await auth.api.revokeSession({ headers: first, body: { token: second.response.token } });
		expect(await auth.api.getSession({ headers })).toBeNull();
		expect(await auth.api.getSession({ headers: first })).toMatchObject({
			user: { email: member.email },
		});

		const third = cookies(await signIn());
		await auth.api.revokeSessions({ headers: first });
		expect(await auth.api.getSession({ headers: first })).toBeNull();
		expect(await auth.api.getSession({ headers: third })).toBeNull();
	});
});

describe("administration", () => {
	it("only grants the three actions to listed IDs and never restores suspended sessions", async () => {
		const config = options();
		const initial = betterAuth({ ...config, ...administrationOptions(true, []) });
		const signup = await initial.api.signUpEmail({ body: member, returnHeaders: true });
		const first = cookies(signup);
		const userId = signup.response.user.id;
		await expect(initial.api.listUsers({ headers: first, query: {} })).rejects.toMatchObject({
			statusCode: 403,
		});
		const operator = await initial.api.signUpEmail({
			body: {
				name: "Operator",
				email: "operator@example.com",
				password: "operator-password",
			},
			returnHeaders: true,
		});
		const operatorId = operator.response.user.id;
		const headers = cookies(operator);
		const auth = betterAuth({ ...config, ...administrationOptions(true, [operatorId]) });
		const { api } = auth;
		await (await auth.$context).internalAdapter.updateUser(userId, { role: "admin" });
		const signIn = () => api.signInEmail({ body: member, returnHeaders: true });
		const second = cookies(await signIn());
		expect(await api.getSession({ headers: second })).toMatchObject({
			user: { role: "admin" },
		});
		await expect(api.listUsers({ headers: second, query: {} })).rejects.toMatchObject({
			statusCode: 403,
		});
		const unauthorized = { headers: second, body: { userId: operatorId } };
		await expect(api.banUser(unauthorized)).rejects.toMatchObject({ statusCode: 403 });
		await expect(api.unbanUser(unauthorized)).rejects.toMatchObject({ statusCode: 403 });

		expect((await api.listUsers({ headers, query: {} })).total).toBe(2);
		await expect(api.banUser({ headers, body: { userId: operatorId } })).rejects.toMatchObject({
			statusCode: 403,
		});
		const twoOperators = betterAuth({
			...config,
			...administrationOptions(true, [operatorId, userId]),
		});
		await expect(twoOperators.api.banUser({ headers, body: { userId } })).rejects.toMatchObject(
			{ statusCode: 403 },
		);
		for (const action of ["set-role", "impersonate-user", "remove-user"]) {
			const request = new Request(`${baseURL}/api/auth/admin/${action}`, {
				method: "POST",
				headers: { ...headers, origin: baseURL, "content-type": "application/json" },
				body: JSON.stringify({ userId, role: "admin" }),
			});
			expect((await auth.handler(request)).status).toBe(404);
		}

		expect(await api.listSessions({ headers: first })).toHaveLength(2);
		await api.banUser({ headers, body: { userId } });
		expect(await api.getSession({ headers: first })).toBeNull();
		expect(await api.getSession({ headers: second })).toBeNull();
		await expect(signIn()).rejects.toMatchObject({ body: { code: "BANNED_USER" } });

		await api.unbanUser({ headers, body: { userId } });
		expect(await api.getSession({ headers: first })).toBeNull();
		expect(await api.getSession({ headers: second })).toBeNull();
		expect(await api.getSession({ headers: cookies(await signIn()) })).toMatchObject({
			user: { id: userId },
		});
	});
});
