type EntityLabel = { singular: string; plural: string };

function normalizeEntityName(name: string) {
  return name.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

const ENTITY_LABELS: Record<string, EntityLabel> = {
  vendor: { singular: "Vendor", plural: "Vendors" },
  customer: { singular: "Customer", plural: "Customers" },
  employee: { singular: "Employee", plural: "Employees" },
  vehicle: { singular: "Vehicle", plural: "Vehicles" },
  expense: { singular: "Expense", plural: "Expenses" },
  b2cpurchase: { singular: "Purchase", plural: "Purchases" },
  b2csale: { singular: "Sale", plural: "Sales" },
  invoice: { singular: "Invoice", plural: "Invoices" },
  vendorbill: { singular: "Vendor Bill", plural: "Vendor Bills" },
  fixedasset: { singular: "Fixed Asset", plural: "Fixed Assets" },
  payment: { singular: "Payment", plural: "Payments" },
  journal: { singular: "Journal", plural: "Journals" },
  cashbanktransfer: { singular: "Cash/Bank Transfer", plural: "Cash/Bank Transfers" },
  modetransfer: { singular: "Mode Transfer", plural: "Mode Transfers" },
  ownerwithdrawal: { singular: "Owner Withdrawal", plural: "Owner Withdrawals" },
  user: { singular: "User", plural: "Users" },
  chartofaccounts: { singular: "Chart of Accounts", plural: "Chart of Accounts" }
};

/** Display name for an entity type ("B2CSale" -> "Sale", "cashBankTransfer" -> "Cash/Bank Transfer"). */
export function getEntityLabel(entityType: string, options?: { plural?: boolean }) {
  const known = ENTITY_LABELS[normalizeEntityName(entityType)];
  if (known) {
    return options?.plural ? known.plural : known.singular;
  }
  const label = entityType
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
  if (!options?.plural) {
    return label;
  }
  return label.endsWith("s") ? label : label + "s";
}
