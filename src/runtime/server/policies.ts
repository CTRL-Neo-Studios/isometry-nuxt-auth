import {
	checkPermission,
	definePermission,
	type Clause,
	type Permission,
	type VerdictOutcome,
} from "@type32/nuxt-cs-utils/runtime";
import { createError, type RequestEvent } from "nuxt/server";
import { actorFor, type Actor } from "./authority";

interface Context<Resource> {
	readonly actor: Actor;
	readonly resource: Resource;
}

type Policy<Resource> = Permission<string, Context<Resource>>;

export function defineAccessPolicy<Resource>(
	id: string,
	check: Clause<Context<Resource>>[],
): Policy<Resource> {
	if (!id.trim() || !check.length)
		throw new Error("[isometry] A policy needs an ID and at least one check.");
	return definePermission({ id, check });
}

export async function checkAccess<Resource>(
	event: RequestEvent,
	policy: Policy<Resource>,
	resource: NoInfer<Resource>,
): Promise<VerdictOutcome> {
	const actor = await actorFor(event);
	const verdict = await checkPermission(policy, { actor, resource });
	return verdict.outcome;
}

export async function requireAccess<Resource>(
	event: RequestEvent,
	policy: Policy<Resource>,
	resource: NoInfer<Resource>,
) {
	const outcome = await checkAccess(event, policy, resource);
	if (outcome === "error") throw createError({ status: 500, statusText: "Access check failed" });
	if (outcome !== "granted")
		throw createError({ status: 403, statusText: "Access denied", data: { outcome } });
}
