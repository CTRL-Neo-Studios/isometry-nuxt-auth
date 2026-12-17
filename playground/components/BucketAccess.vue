<script setup lang="ts">
const { fetchSession } = useUserSession();
const pending = ref(false);
const result = ref("");

async function inspect(id: string) {
	pending.value = true;
	result.value = "";
	try {
		const response = await fetch(`/api/buckets/${id}`);
		if (response.status === 401) {
			await fetchSession({ force: true });
			return;
		}
		const body = await response.json();
		if (response.status === 403) {
			result.value =
				body.data?.outcome === "prerequisite_missing"
					? "Ask an operator for buckets.inspect, directly or through a role. Then try again."
					: "Archived buckets are restricted, even with the inspection grant.";
		} else if (response.ok) {
			result.value = `${body.id} · ${body.limitGiB} GiB limit · Versioning ${body.versioning ? "on" : "off"}`;
		} else result.value = "Could not check access. Try again.";
	} catch {
		result.value = "Could not reach the server. Try again.";
	} finally {
		pending.value = false;
	}
}
</script>

<template>
	<section>
		<h2>Bucket access</h2>
		<p>
			Inspect an example bucket’s settings. The server checks your current grants on every
			request.
		</p>
		<div class="row">
			<button :disabled="pending" @click="inspect('studio')">Inspect studio</button>
			<button :disabled="pending" @click="inspect('archive')">Inspect archive</button>
		</div>
		<p role="status" v-if="result">{{ result }}</p>
	</section>
</template>
