import { AccountSubType } from "@/lib/prisma-enums";

export type PaymentMethod = "CASH" | "BANK" | "CHEQUE" | "ONLINE";

const BANK_METHODS = new Set(["BANK", "CHEQUE", "ONLINE"]);

export function normalizePaymentMethod(method: unknown): PaymentMethod {
  const value = (method || "CASH").toString().trim().toUpperCase();
  if (value !== "CASH" && value !== "BANK" && value !== "CHEQUE" && value !== "ONLINE") {
    throw Error("Invalid payment method");
  }
  return value;
}

/** Cash payments settle through a CASH account; bank, cheque and online payments through a BANK account. */
export function getSettlementAccountSubType(method: unknown) {
  return BANK_METHODS.has(normalizePaymentMethod(method)) ? AccountSubType.BANK : AccountSubType.CASH;
}

function isSettlementSubType(subType: string) {
  return subType === AccountSubType.CASH || subType === AccountSubType.BANK;
}

type SettlementAccount = {
  id: string;
  code: string;
  name: string;
  accountSubType: string;
  isActive?: boolean;
  bankAccountTitle?: string | null;
  bankAccountNumber?: string | null;
  bankIban?: string | null;
};

export function formatAccountLabel(account: Pick<SettlementAccount, "code" | "name"> & Partial<SettlementAccount>) {
  const base = account.code + " - " + account.name;
  const bankDetails = [
    account.bankAccountTitle,
    account.bankAccountNumber ? "A/C " + account.bankAccountNumber : null,
    account.bankIban ? "IBAN " + account.bankIban : null
  ].filter(Boolean);
  const label = bankDetails.length > 0 ? base + " • " + bankDetails.join(" • ") : base;
  return account.isActive === false ? label + " (Inactive)" : label;
}

/** Accounts that can settle a payment made with `method`. */
export function filterSettlementAccounts<T extends SettlementAccount>(
  accounts: T[],
  method: unknown,
  options: { includeSelectedId?: string; includeInactiveSelected?: boolean; activeOnly?: boolean } = {}
) {
  const { includeSelectedId, includeInactiveSelected = true, activeOnly = true } = options;
  return accounts.filter(account => {
    const matchesMethod =
      isSettlementSubType(account.accountSubType) && account.accountSubType === getSettlementAccountSubType(method);
    if (!matchesMethod) {
      return false;
    }
    return (
      !activeOnly ||
      account.isActive !== false ||
      Boolean(includeInactiveSelected && includeSelectedId && account.id === includeSelectedId)
    );
  });
}
