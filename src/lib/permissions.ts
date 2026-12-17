export const PERMISSIONS = {
  DASHBOARD: "dashboard",
  B2C_PURCHASE: "b2c_purchase",
  B2C_SALE: "b2c_sale",
  EXPENSES: "expenses",
  VENDORS: "vendors",
  CUSTOMERS: "customers",
  VEHICLES: "vehicles",
  EMPLOYEES: "employees",
  LEDGER: "ledger",
  CASH_BANK_LEDGER: "cash_bank_ledger",
  TRIAL_BALANCE: "trial_balance",
  PROFIT: "profit",
  CHART_OF_ACCOUNTS: "chart_of_accounts",
  ACTIVITY_LOG: "activity_log",
  SETTINGS: "settings",
  SETTINGS_USERS: "settings_users",
  SETTINGS_COMPANY: "settings_company",
  SETTINGS_SYSTEM: "settings_system",
  SETTINGS_BANKS: "settings_banks"
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
export type PermissionAction = "canView" | "canCreate" | "canEdit" | "canDelete" | "canExport";
export type PermissionMap = Record<string, Partial<Record<PermissionAction, boolean>> | undefined>;
export type PermissionUser = { role?: string; permissions?: PermissionMap } | null | undefined;
