import { defineServerAuth } from "@nuxtjs/better-auth/config";
import { preset, type PresetConfig } from "./preset";

export default defineServerAuth(({ runtimeConfig, db }) =>
	preset(runtimeConfig.isometry as PresetConfig, db === null),
);
