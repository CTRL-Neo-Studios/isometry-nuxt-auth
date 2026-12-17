<script setup lang="ts">
const { user, ready, signOut, fetchSession } = useUserSession();
const client = useAuthClient();
const { oidcEnabled } = useAppConfig();
useHead({ title: "Isometry Auth · Playground" });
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
	if (query.has("error")) {
		error.value = query.has("oidc")
			? "OIDC failed. If you already have an account, sign in with your password and link it."
			: "This link is invalid or expired. Request another email.";
	}
	if (token || query.has("error")) history.replaceState(history.state, "", location.pathname);
});

function select(next: keyof typeof actions) {
	mode.value = next;
	password.value = "";
	error.value = "";
	message.value = "";
}

async function connect() {
	if (!client || busy.value) return;
	busy.value = true;
	error.value = "";
	message.value = "";
	try {
		const options = { provider: "logto", callbackURL: "/", errorCallbackURL: "/?oidc=1" };
		const result = user.value
			? await client.linkSocial(options)
			: await client.signIn.social(options);
		if (result.error) error.value = "Could not start OIDC. Check the provider settings.";
	} catch {
		error.value = "Could not reach the identity provider.";
	} finally {
		busy.value = false;
	}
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
	<main :class="{ compact: !user || mode === 'reset' }">
		<header class="row">
			<svg width="34" height="38" viewBox="0 0 34 38" fill="currentColor" aria-hidden="true">
				<path d="M17 1 33 10 17 19 1 10Z M1 13 15.5 21.2V37L1 29Z" />
				<path d="M33 13 18.5 21.2V37L33 29Z" opacity=".55" />
			</svg>
			<div>
				<h1>Isometry Auth</h1>
				<small>Developer playground</small>
			</div>
		</header>
		<p v-if="!ready">Checking session…</p>
		<div v-else-if="user && mode !== 'reset'" :key="user.id" class="workspace">
			<div class="stack">
				<section>
					<h2>Account</h2>
					<p>Signed in as {{ user.email }}</p>
					<code>{{ user.id }}</code>
					<div class="row">
						<a href="/api/profile">View protected profile</a>
						<button @click="signOut()">Sign out</button>
					</div>
					<button v-if="oidcEnabled" :disabled="busy" @click="connect">
						Link OIDC account
					</button>
					<p v-if="error" role="alert">{{ error }}</p>
				</section>
				<BucketAccess />
				<SessionList />
			</div>
			<GrantEditor />
		</div>
		<form v-else class="panel" @submit.prevent="submit">
			<h2>{{ actions[mode] }}</h2>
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
			<button class="primary" type="submit" :disabled="busy">{{ actions[mode] }}</button>
			<template v-if="mode === 'login'">
				<button v-if="oidcEnabled" type="button" :disabled="busy" @click="connect">
					Continue with OIDC
				</button>
				<button type="button" :disabled="busy" @click="select('register')">
					Register instead
				</button>
				<div class="row">
					<button class="link" type="button" :disabled="busy" @click="select('resend')">
						Resend verification
					</button>
					<button class="link" type="button" :disabled="busy" @click="select('forgot')">
						Forgot password?
					</button>
				</div>
			</template>
			<button v-else type="button" :disabled="busy" @click="select('login')">
				Back to sign in
			</button>
		</form>
	</main>
</template>

<style>
* {
	box-sizing: border-box;
}
body {
	margin: 0;
	font:
		1rem/1.5 system-ui,
		sans-serif;
	color: #1a2e32;
	background: #f3f6f5;
	--accent: #00675f;
	--line: #d5dfdc;
}
main {
	max-width: 58rem;
	padding: 1rem;
	margin: 5vh auto;
}
main.compact {
	max-width: 27rem;
	margin-top: 10vh;
}
header.row {
	justify-content: flex-start;
	gap: 0.9rem;
	margin-bottom: 1.6rem;
}
header svg,
a,
.link {
	color: var(--accent);
}
small,
code,
p {
	color: #526561;
}
h1,
h2,
p {
	margin: 0;
}
h1,
h2 {
	letter-spacing: -0.035em;
	line-height: 1.2;
}
h1 {
	font-size: 1.45rem;
}
h2 {
	font-size: 1.2rem;
}
p,
code {
	overflow-wrap: anywhere;
}
code {
	font-size: 0.85rem;
	user-select: all;
}
.row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.6rem;
}
.workspace {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
	gap: 1.25rem;
	align-items: start;
}
.stack,
section,
form,
label,
fieldset {
	display: grid;
	gap: 0.9rem;
	min-width: 0;
}
.stack {
	gap: 1.25rem;
}
section,
.panel {
	border-radius: 1rem;
	border: 1px solid var(--line);
	background: white;
	padding: clamp(1rem, 4vw, 1.6rem);
	box-shadow: 0 3px 10px #183d3207;
}
fieldset {
	border: 0;
	padding: 0;
	margin: 0;
}
hr {
	width: 100%;
	border: 0;
	border-top: 1px solid var(--line);
}
label {
	font-size: 0.9rem;
	font-weight: 600;
	gap: 0.35rem;
}
button,
input,
select {
	font: inherit;
	color: inherit;
	border: 1px solid #b9c9c5;
	background: white;
	border-radius: 0.55rem;
	min-width: 0;
	padding: 0.62rem 0.82rem;
}
input,
select {
	width: 100%;
	font-size: 1rem;
	font-weight: 400;
}
button,
a {
	cursor: pointer;
	font-size: 0.9rem;
	font-weight: 600;
}
button:hover:not(:disabled) {
	background: #edf5f2;
}
button.primary {
	background: var(--accent);
	color: white;
	border-color: var(--accent);
}
button.primary:hover:not(:disabled) {
	background: #034a46;
}
button:disabled {
	opacity: 0.6;
	cursor: wait;
}
.link {
	border: 0;
	padding: 0.4rem 0;
	text-decoration: underline;
}
:focus-visible {
	outline: 3px solid #108578;
	outline-offset: 3px;
}
[role="status"],
.badge {
	background: #e7f5ed;
	color: #135948;
	border-radius: 0.5rem;
	padding: 0.65rem;
	font-size: 0.9rem;
}
.badge {
	padding: 0.22rem 0.55rem;
	font-size: 0.78rem;
	font-weight: 600;
}
[role="alert"],
.danger {
	color: #a02b23;
}
</style>
