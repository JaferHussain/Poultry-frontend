import { PERMISSIONS, type PermissionAction, type PermissionUser } from "@/lib/permissions";

/** Null-safe permission check used by the navigation and settings screens. */
export function hasPermission(user: PermissionUser, permission: string, action: PermissionAction) {
  return (
    user?.role === "ADMIN" ||
    !!user?.permissions?.[permission]?.[action] ||
    (!!permission.startsWith("settings_") && !!user?.permissions?.[PERMISSIONS.SETTINGS]?.[action])
  );
}
