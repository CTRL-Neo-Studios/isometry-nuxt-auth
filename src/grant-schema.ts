export function grantSchema(dialect: string, roles: boolean, permissions: boolean) {
	const core = dialect === "sqlite" ? "sqlite" : "pg";
	const parts = [
		`import { ${core}Table as table, text, integer, primaryKey } from 'drizzle-orm/${core}-core'`,
		`import { user } from '#auth/schema'`,
		`const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' })`,
	];
	if (roles)
		parts.push(`
    export const isometryRole = table('isometry_role', {
      id: text('id').primaryKey(),
      name: text('name').notNull().unique(),
      rank: integer('rank'),
    })
    const roleId = () => text('role_id').notNull().references(() => isometryRole.id, { onDelete: 'cascade' })
    export const isometryUserRole = table('isometry_user_role', {
      userId: userId(), roleId: roleId(),
    }, t => [primaryKey({ columns: [t.userId, t.roleId] })])`);
	if (permissions)
		parts.push(`
    export const isometryUserPermission = table('isometry_user_permission', {
      userId: userId(), permission: text('permission').notNull(),
    }, t => [primaryKey({ columns: [t.userId, t.permission] })])`);
	if (roles && permissions)
		parts.push(`
    export const isometryRolePermission = table('isometry_role_permission', {
      roleId: roleId(), permission: text('permission').notNull(),
    }, t => [primaryKey({ columns: [t.roleId, t.permission] })])`);
	return parts.join("\n");
}
