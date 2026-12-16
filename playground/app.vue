<script setup lang="ts">
const { user, ready, signOut, fetchSession } = useUserSession();
const client = useAuthClient();
const actions = {
	login: "Sign in",
	register: "Create account",
	resend: "Resend verification",
	forgot: "Request password reset",
	reset: "Set new password",
};
const mode = ref<keyof typeof actions>("login");
const email = ref("");
const password = ref("");
const busy = ref(false);
const error = ref("");
const message = ref("");
let token = "";

onMounted(() => {
	const query = new URLSearchParams(location.search);
	token = query.get("token") ?? "";
	if (token) mode.value = "reset";
	if (query.has("error")) error.value = "This link is invalid or expired. Request another email.";
	if (token || query.has("error")) history.replaceState(history.state, "", location.pathname);
});

function select(next: keyof typeof actions) {
	mode.value = next;
	password.value = "";
	error.value = "";
	message.value = "";
}

async function submit() {
	if (!client || busy.value) return;
	busy.value = true;
	error.value = "";
	message.value = "";
	const credentials = { email: email.value, password: password.value };
	const action = mode.value;
	try {
		const requests = {
			login: () => client.signIn.email(credentials),
			register: () => client.signUp.email({ ...credentials, name: email.value }),
			resend: () => client.sendVerificationEmail({ email: email.value }),
			forgot: () =>
				client.requestPasswordReset({ email: email.value, redirectTo: location.origin }),
			reset: () => client.resetPassword({ token, newPassword: password.value }),
		};
		const result = await requests[action]();
		if (result.error) {
			error.value = result.error.message || "Request failed. Please try again.";
			return;
		}
		select("login");
		if (action === "login") await fetchSession({ force: true });
		else if (action === "reset") {
			token = "";
			message.value = "Password changed. Sign in again.";
		} else {
			message.value = "If eligible, check your inbox for a link. You can then sign in.";
		}
	} catch {
		error.value = "Could not reach the authentication service.";
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<main>
		<h1>Isometry Auth</h1>
		<p v-if="!ready">Checking session…</p>
		<template v-else-if="user && mode !== 'reset'">
			<p>Signed in as {{ user.email }}</p>
			<a href="/api/profile">View protected profile</a>
			<SessionList />
			<button @click="signOut()">Sign out</button>
		</template>
		<form v-else @submit.prevent="submit">
			<label v-if="mode !== 'reset'">
				Email<input v-model="email" type="email" autocomplete="email" required />
			</label>
			<label v-if="mode !== 'forgot' && mode !== 'resend'">
				{{ mode === "reset" ? "New password" : "Password" }}
				<input
					v-model="password"
					type="password"
					:autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
					minlength="8"
					required
				/>
			</label>
			<p v-if="error" role="alert">{{ error }}</p>
			<p v-if="message" role="status">{{ message }}</p>
			<button type="submit" :disabled="busy">{{ actions[mode] }}</button>
			<template v-if="mode === 'login'">
				<button type="button" :disabled="busy" @click="select('register')">
					Register instead
				</button>
				<button type="button" :disabled="busy" @click="select('resend')">
					Resend verification
				</button>
				<button type="button" :disabled="busy" @click="select('forgot')">
					Forgot password?
				</button>
			</template>
			<button v-else type="button" :disabled="busy" @click="select('login')">
				Back to sign in
			</button>
		</form>
	</main>
</template>

<style>
body {
	font:
		1rem/1.5 system-ui,
		sans-serif;
	color-scheme: light dark;
	background: Canvas;
	color: CanvasText;
}
main {
	max-width: 24rem;
	margin: 6vh auto;
	padding: 1rem;
}
form,
label,
main,
section {
	display: grid;
	gap: 0.75rem;
}
button,
input {
	font: inherit;
	padding: 0.5rem;
}
</style>
