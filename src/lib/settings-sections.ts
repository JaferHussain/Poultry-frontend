import { hasPermission } from "@/lib/permission-utils-client";
import { PERMISSIONS, type PermissionUser } from "@/lib/permissions";

export const SETTINGS_SECTIONS = ["users", "company", "system", "banks"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const SETTINGS_SECTION_PERMISSIONS: Record<SettingsSection, string> = {
  users: PERMISSIONS.SETTINGS_USERS,
  company: PERMISSIONS.SETTINGS_COMPANY,
  system: PERMISSIONS.SETTINGS_SYSTEM,
  banks: PERMISSIONS.SETTINGS_BANKS
};

export const SETTINGS_SECTION_LABELS: Record<SettingsSection, string> = {
  users: "Users",
  company: "Company",
  system: "System",
  banks: "Banks"
};

export const SETTINGS_PERMISSION_LIST = SETTINGS_SECTIONS.map(section => SETTINGS_SECTION_PERMISSIONS[section]);

export function canAccessSettings(user: PermissionUser) {
  return SETTINGS_SECTIONS.filter(section => hasPermission(user, SETTINGS_SECTION_PERMISSIONS[section], "canView")).length > 0;
}
