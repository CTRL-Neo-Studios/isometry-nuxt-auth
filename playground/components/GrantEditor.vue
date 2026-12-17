<script setup lang="ts">
const client = useAuthClient();
const { user } = useUserSession();
const permission = "buckets.inspect";
type Role = { id: string; name: string; rank: number | null };
const members = shallowRef<Array<{ id: string; email: string }>>([]);
const memberId = ref("");
const roleId = ref("");
const draft = ref({ id: "", name: "" });
const busy = ref(false);
const error = ref("");
const message = ref("");

async function grants() {
	const [roles, assignments, direct, inherited] = await Promise.all([
		$fetch<Role[]>("/api/isometry/roles"),
		$fetch<Array<{ userId: string; roleId: string }>>("/api/isometry/user-roles"),
		$fetch<Array<{ userId: string; permission: string }>>("/api/isometry/user-permissions"),
		$fetch<Array<{ roleId: string; permission: string }>>("/api/isometry/role-permissions"),
	]);
	return { roles, assignments, direct, inherited };
}
const state = shallowRef<Awaited<ReturnType<typeof grants>>>();
const assigned = computed(() =>
	state.value?.assignments.some(
		(row) => row.userId === memberId.value && row.roleId === roleId.value,
	),
);
const direct = computed(() =>
	state.value?.direct.some(
		(row) => row.userId === memberId.value && row.permission === permission,
	),
);
const inherited = computed(() =>
	state.value?.inherited.some(
		(row) => row.roleId === roleId.value && row.permission === permission,
	),
);

function edit(id: string) {
	roleId.value = id;
	const role = state.value?.roles.find((row) => row.id === id);
	draft.value = { id, name: role?.name ?? "" };
}

onMounted(async () => {
	if (!client) return;
	try {
		const profile = await $fetch("/api/profile");
		if (!profile.operator) return;
		const accounts = await client.admin.listUsers({ query: {} });
		if (accounts.error) {
			error.value = "Could not list users. Check operator access.";
			return;
		}
		members.value = accounts.data.users.filter((member) => member.id !== user.value?.id);
		memberId.value = members.value[0]?.id ?? "";
		state.value = await grants();
		edit(state.value.roles[0]?.id ?? "");
	} catch {
		error.value = "Could not load access settings. Reload to try again.";
	}
});

async function save(
	path: "roles" | "user-roles" | "user-permissions" | "role-permissions",
	method: "POST" | "DELETE" | "PATCH",
	body: Record<string, string>,
) {
	if (busy.value) return;
	busy.value = true;
	error.value = "";
	message.value = "";
	try {
		await $fetch(`/api/isometry/${path}`, { method, body });
		message.value = "Changes saved.";
		state.value = await grants();
		if (path === "roles") edit(method === "DELETE" ? "" : draft.value.id);
	} catch (cause) {
		const status =
			cause instanceof Error && "statusCode" in cause ? cause.statusCode : undefined;
		error.value =
			status === 409
				? "That role or grant already exists."
				: status === 403
					? "This change isn't allowed. Check operator access and the site URL."
					: "Could not sync access settings. Reload before retrying.";
	} finally {
		busy.value = false;
	}
}

function deleteRole() {
	if (window.confirm(`Delete ${roleId.value} and all its assignments and grants?`)) {
		void save("roles", "DELETE", { id: roleId.value });
	}
}
</script>

<template>
	<section v-if="state || error" class="operator">
		<div class="row">
			<h2>Manage access</h2>
			<span class="badge">Operator</span>
		</div>
		<fieldset v-if="state" :disabled="busy">
			<label
				>Role
				<select v-model="roleId" @change="edit(roleId)">
					<option value="">New role</option>
					<option v-for="role in state.roles" :key="role.id" :value="role.id">
						{{ role.name }} · {{ role.id }}
					</option>
				</select>
			</label>
			<form @submit.prevent="save('roles', roleId ? 'PATCH' : 'POST', draft)">
				<label v-if="!roleId"
					>Role ID<input
						v-model.trim="draft.id"
						required
						maxlength="128"
						pattern="[A-Za-z0-9][A-Za-z0-9_.:\-]*"
						placeholder="editor"
				/></label>
				<label
					>Display name<input
						v-model.trim="draft.name"
						required
						maxlength="128"
						placeholder="Editor"
				/></label>
				<div class="row">
					<button class="primary" type="submit">
						{{ roleId ? "Save role" : "Create role" }}
					</button>
					<button v-if="roleId" type="button" class="danger" @click="deleteRole">
						Delete role
					</button>
				</div>
			</form>
			<button
				v-if="roleId"
				@click="
					save('role-permissions', inherited ? 'DELETE' : 'POST', { roleId, permission })
				"
			>
				{{
					inherited ? "Remove buckets.inspect from role" : "Grant buckets.inspect to role"
				}}
			</button>
			<hr />
			<template v-if="members.length">
				<label
					>Member<select v-model="memberId">
						<option v-for="member in members" :key="member.id" :value="member.id">
							{{ member.email }}
						</option>
					</select></label
				>
				<button
					v-if="roleId"
					@click="
						save('user-roles', assigned ? 'DELETE' : 'POST', {
							userId: memberId,
							roleId,
						})
					"
				>
					{{ assigned ? "Unassign" : "Assign" }} {{ roleId }}
				</button>
				<button
					@click="
						save('user-permissions', direct ? 'DELETE' : 'POST', {
							userId: memberId,
							permission,
						})
					"
				>
					{{ direct ? "Revoke direct grant" : "Grant buckets.inspect directly" }}
				</button>
			</template>
			<p v-else>
				Register a second account to assign access. You can’t change your own grants.
			</p>
		</fieldset>
		<p v-if="message" role="status">{{ message }}</p>
		<p v-if="error" role="alert">{{ error }}</p>
	</section>
</template>
