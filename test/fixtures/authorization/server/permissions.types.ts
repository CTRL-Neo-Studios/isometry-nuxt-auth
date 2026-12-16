import { expectTypeOf } from "vitest";

expectTypeOf(requirePermission).parameter(1).toEqualTypeOf<"buckets.create" | "buckets.edit">();
