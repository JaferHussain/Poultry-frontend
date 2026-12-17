import { PERMISSIONS, type PermissionAction, type PermissionUser } from "@/lib/permissions";

/** Admins can do everything; settings sections also accept the general settings permission. */
export function hasPermission(user: PermissionUser, permission: string, action: PermissionAction) {
  return (
    user?.role === "ADMIN" ||
    !!user!.permissions![permission]?.[action] ||
    (!!permission.startsWith("settings_") && !!user!.permissions![PERMISSIONS.SETTINGS]?.[action]) ||
    false
  );
}
