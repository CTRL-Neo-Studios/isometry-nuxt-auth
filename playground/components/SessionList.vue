<script setup lang="ts">
const client = useAuthClient();
const { session, fetchSession } = useUserSession();
// Revocation tokens stay in this component, not in the SSR payload.
const sessions = shallowRef<Array<{ id: string; token: string; createdAt: Date }>>([]);
const error = ref("");
const busy = ref(false);

async function manage(action: "list" | "all" | "one", token?: string) {
	if (!client || busy.value) return;
	busy.value = true;
	error.value = "";
	try {
		if (action !== "list") {
			const result = token
				? await client.revokeSession({ token })
				: await client.revokeSessions();
			if (!result.data?.status) {
				error.value = result.error?.message || "Could not revoke the session.";
				return;
			}
			await fetchSession({ force: true });
			if (!session.value) return;
		}
		const result = await client.listSessions();
		sessions.value = result.data ?? [];
		if (result.error) error.value = result.error.message || "Sign in again to view sessions.";
	} catch {
		error.value = "Could not reach the session service.";
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<section aria-label="Sessions">
		<h2>Sessions</h2>
		<button :disabled="busy" @click="manage('list')">View active sessions</button>
		<p v-if="error" role="alert">{{ error }}</p>
		<div v-for="item in sessions" :key="item.id" class="row">
			{{ item.createdAt.toLocaleString() }}
			<span v-if="session?.id === item.id">(current)</span>
			<button v-else :disabled="busy" @click="manage('one', item.token)">Revoke</button>
		</div>
		<button v-if="sessions.length" :disabled="busy" @click="manage('all')">
			Sign out everywhere
		</button>
	</section>
</template>
