import { format } from "date-fns";
import { LoaderCircle, CalendarIcon, RefreshCcw } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { AMOUNT_TOLERANCE, isZeroAmount, absoluteAmount } from "@/lib/accounting/amounts";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";
import { TheirAccountPicker, kindsFor } from "@/components/party-accounts";
import { formatCurrency, cn } from "@/lib/utils";
function toPartyType(type) {
  if (type && type.toUpperCase().includes("VENDOR")) {
    return "VENDOR";
  } else {
    return "CUSTOMER";
  }
}
function toTransactionOption(transaction) {
  const dateLabel = format(new Date(transaction.date), "dd MMM yyyy");
  const statusLabel =
    Math.abs(transaction.remainingAmount) < AMOUNT_TOLERANCE
      ? "Settled"
      : transaction.remainingAmount > 0
        ? `Open ${formatCurrency(transaction.remainingAmount)}`
        : `Advance ${formatCurrency(Math.abs(transaction.remainingAmount))}`;
  return {
    value: transaction.id,
    label: `${transaction.number} • ${dateLabel} • ${transaction.partyName} • ${transaction.weightKg.toFixed(3)} KG • ${formatCurrency(transaction.amount)} • ${statusLabel}`,
    summary: transaction
  };
}
export function PaymentForm({
  open,
  onOpenChange,
  mode,
  vendors,
  customers,
  accounts,
  initialData
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  vendors?: any;
  customers?: any;
  accounts?: any;
  initialData?: any;
}) {
  const router = useRouter();
  const { mode: contextMode, setIsBusy } = useBusinessMode();
  const defaultMode = mode || contextMode;
  const isEditing = !!initialData;
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [partyBalance, setPartyBalance] = useState(null);
  const [partyBalanceStatus, setPartyBalanceStatus] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const [date, setDate] = useState(new Date());
  const [paymentMode, setPaymentMode] = useState(mode || initialData?.mode || contextMode);
  const [allocationType, setAllocationType] = useState("standalone");
  // One plain question instead of the "link" box: what is this money for?
  // balance = pays off what they owe (most common), advance = paid before goods, bill = settles one invoice.
  const [purpose, setPurpose] = useState<"balance" | "advance" | "bill">("balance");
  // B2B, admin only: money the other way. Customer: we give them money (they owe more). Vendor: they give us money.
  const [reverse, setReverse] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [transactionQuery, setTransactionQuery] = useState("");
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
  const [transactionsError, setTransactionsError] = useState(null);
  const [transactionOptions, setTransactionOptions] = useState([]);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      type: "VENDOR",
      paymentMethod: "CASH",
      transactionId: ""
    }
  });
  const partyType = watch("type") || "VENDOR";
  const personId = watch("personId");
  const transactionId = watch("transactionId");
  const accountId = watch("accountId");
  const paymentMethod = watch("paymentMethod") || "CASH";
  const chequeClearingDate = watch("chequeClearingDate");
  const isNegativeAmount = Number.parseFloat(String(watch("amount") ?? "").trim()) < 0;
  // A new receipt/payment not linked to an invoice that is more than the balance due: the extra is kept as an advance.
  const enteredAmount = Math.abs(Number.parseFloat(String(watch("amount") ?? "").trim()) || 0);
  const advancePart =
    !reverse && !isEditing && !transactionId && partyBalance !== null
      ? Math.round((enteredAmount - Math.max(0, Number(partyBalance))) * 100) / 100
      : 0;
  const createsAdvance = advancePart >= 0.01;
  // What is still owed right now (receivable for a customer, payable for a vendor); an "Advance" only starts after this is cleared.
  const owedNow = !isEditing && partyBalance !== null ? Math.max(0, Number(partyBalance)) : 0;
  const canReverse = !isEditing && isAdmin && paymentMode === "B2B";
  const isReverse = canReverse && reverse;
  // New payment by Online / Bank: the person's saved account (or one typed in). Needed when we pay out.
  const [theirAccount, setTheirAccount] = useState("");
  const askTheirAccount = !isEditing && !!personId && kindsFor(paymentMethod).length > 0;
  const weGive = partyType === "VENDOR" ? !isReverse : isReverse;
  // After "give to customer" / "receive from vendor" the party balance goes up by the amount.
  const balanceAfterReverse = partyBalance !== null ? Math.round((Number(partyBalance) + enteredAmount) * 100) / 100 : null;
  useEffect(() => {
    setReverse(false);
    if (!open || isEditing) return;
    let active = true;
    fetch("/api/auth/me")
      .then(response => (response.ok ? response.json() : null))
      .then(data => active && setIsAdmin(data?.user?.role === "ADMIN"))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, isEditing]);
  const normalizedAccounts = useMemo(
    () =>
      accounts.map(account => ({
        ...account,
        code: account.code || "",
        accountSubType: account.accountSubType || account.type || "BANK"
      })),
    [accounts]
  );
  const settlementAccounts = useMemo(
    () =>
      filterSettlementAccounts(normalizedAccounts, paymentMethod, {
        includeSelectedId: accountId
      }),
    [normalizedAccounts, paymentMethod, accountId]
  );
  const fetchPartyBalance = async (silent = false) => {
    if (!personId) {
      setPartyBalance(null);
      setPartyBalanceStatus(null);
      return;
    }
    setIsLoadingBalance(true);
    try {
      const response = await fetch(`/api/ledger/balance?entityId=${personId}&type=${partyType}&mode=${paymentMode}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch balance"));
      }
      const data = await response.json();
      setPartyBalance(data.balance);
      setPartyBalanceStatus(data.status || null);
    } catch (error) {
      console.error("Failed to fetch balance", error);
      setPartyBalance(null);
      setPartyBalanceStatus(null);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh balance"));
      }
    } finally {
      setIsLoadingBalance(false);
    }
  };
  useEffect(() => {
    fetchPartyBalance();
  }, [personId, partyType, paymentMode]);
  useEffect(() => {
    (async () => {
      if (open) {
        if (initialData?.id) {
          setIsLoadingData(true);
          try {
            const initialMode = initialData.mode || defaultMode;
            setPaymentMode(initialMode);
            const url =
              toPartyType(initialData.type) === "VENDOR"
                ? `/api/payments/vendor/${initialData.id}`
                : `/api/payments/customer/${initialData.id}`;
            const response = await fetch(`${url}?mode=${initialMode}`);
            if (!response.ok) {
              throw Error(await getErrorMessageFromResponse(response, "Failed to fetch payment details"));
            }
            const data = await response.json();
            const loadedPartyType = toPartyType(data.partyType || data.type);
            const linkedOption = data.linkedTransaction ? toTransactionOption(data.linkedTransaction) : null;
            setPaymentMode(data.mode || initialMode);
            setAllocationType(data.transactionLinkKind || "standalone");
            setPurpose(data.transactionId ? "bill" : "balance");
            setSelectedTransaction(linkedOption);
            setTransactionOptions(linkedOption ? [linkedOption] : []);
            setTransactionQuery("");
            setDate(new Date(data.paymentDate || data.date));
            setEditingPaymentId(data.paymentId || null);
            setValue("type", loadedPartyType);
            setValue("personId", data.vendorId || data.customerId || initialData.personId);
            setValue("transactionId", data.transactionId || "");
            setValue("amount", Number(data.amount));
            setValue("paymentMethod", data.paymentMethod || "CASH");
            setValue("accountId", data.accountId || initialData.accountId || "");
            setValue("notes", data.notes || initialData.notes || "");
            setValue("chequeNumber", data.chequeNumber || "");
            setValue("chequeBank", data.chequeBank || "");
            setValue(
              "chequeClearingDate",
              data.chequeClearDate ? format(new Date(data.chequeClearDate), "yyyy-MM-dd") : ""
            );
            setValue("onlineReference", data.onlineReference || data.onlineRef || "");
          } catch (error) {
            console.error("Error fetching payment details:", error);
            toast.error(getErrorMessage(error, "Could not load latest details. Showing cached data."));
            setDate(new Date(initialData.date));
            setPaymentMode(initialData.mode || defaultMode);
            setAllocationType("standalone");
            setPurpose("balance");
            setSelectedTransaction(null);
            setTransactionOptions([]);
            setTransactionQuery("");
            setEditingPaymentId(null);
            setValue("type", toPartyType(initialData.type));
            setValue("personId", initialData.personId);
            setValue("transactionId", "");
            setValue("amount", initialData.amount);
            setValue("paymentMethod", initialData.paymentMethod || "CASH");
            setValue("accountId", initialData.accountId || "");
            setValue("notes", initialData.notes || "");
            setValue("chequeNumber", initialData.chequeNumber || "");
            setValue("chequeBank", initialData.chequeBank || "");
            setValue(
              "chequeClearingDate",
              initialData.chequeClearDate ? format(new Date(initialData.chequeClearDate), "yyyy-MM-dd") : ""
            );
            setValue("onlineReference", initialData.onlineRef || "");
          } finally {
            setIsLoadingData(false);
          }
          return;
        }
        setPaymentMode(defaultMode);
        setAllocationType("standalone");
        setPurpose("balance");
        setSelectedTransaction(null);
        setTransactionOptions([]);
        setTransactionQuery("");
        setEditingPaymentId(null);
        reset({
          type: "VENDOR",
          paymentMethod: "CASH",
          transactionId: "",
          personId: "",
          accountId: "",
          amount: "",
          notes: "",
          chequeNumber: "",
          chequeBank: "",
          chequeClearingDate: "",
          onlineReference: ""
        });
        setDate(new Date());
      }
    })();
  }, [defaultMode, initialData, open, reset, setValue]);
  useEffect(() => {
    if (!open || !personId || allocationType === "direct" || purpose !== "bill") {
      if (!personId && !selectedTransaction) {
        setTransactionOptions([]);
      }
      setTransactionsError(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsLoadingTransactions(true);
      setTransactionsError(null);
      try {
        const params = new URLSearchParams({
          type: partyType,
          personId,
          mode: paymentMode,
          query: transactionQuery
        });
        if (editingPaymentId) {
          params.set("excludePaymentId", editingPaymentId);
        }
        const response = await fetch(`/api/payments/transactions?${params.toString()}`);
        if (!response.ok) {
          throw Error(await getErrorMessageFromResponse(response, "Failed to fetch transactions"));
        }
        const data = await response.json();
        const options = Array.isArray(data.items) ? data.items.map(toTransactionOption) : [];
        if (selectedTransaction && !options.some(option => option.value === selectedTransaction.value)) {
          options.unshift(selectedTransaction);
        }
        setTransactionOptions(options);
      } catch (error) {
        console.error("Failed to fetch linked transactions", error);
        setTransactionsError(getErrorMessage(error, "Failed to fetch linked transactions"));
      } finally {
        setIsLoadingTransactions(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    open,
    personId,
    partyType,
    paymentMode,
    transactionQuery,
    isEditing,
    editingPaymentId,
    selectedTransaction,
    allocationType,
    purpose
  ]);
  useEffect(() => {
    if (paymentMethod === "CHEQUE") {
      setValue("onlineReference", "");
      return;
    }
    if (paymentMethod === "ONLINE") {
      setValue("chequeNumber", "");
      setValue("chequeBank", "");
      setValue("chequeClearingDate", "");
      return;
    }
    setValue("chequeNumber", "");
    setValue("chequeBank", "");
    setValue("chequeClearingDate", "");
    setValue("onlineReference", "");
  }, [paymentMethod, setValue]);
  useEffect(() => {
    const isValidAccount = settlementAccounts.some(account => account.id === accountId);
    if (accountId && !isValidAccount) {
      setValue("accountId", "");
    } else if (!accountId && settlementAccounts.length === 1) {
      setValue("accountId", settlementAccounts[0].id);
    }
  }, [accountId, settlementAccounts, setValue]);
  const onSubmit = async values => {
    if (!values.personId) {
      toast.error("Please select a person");
      return;
    }
    if (!values.accountId) {
      toast.error(paymentMethod === "CASH" ? "Please select a cash account" : "Please select a bank account");
      return;
    }
    if (askTheirAccount && weGive && !theirAccount) {
      toast.error(`Choose or enter the ${partyType === "VENDOR" ? "vendor" : "customer"}'s JazzCash / EasyPaisa / bank account`);
      return;
    }
    const paidTo = askTheirAccount && theirAccount ? `${weGive ? "Paid to" : "Received from"} ${theirAccount}` : "";
    const parsedAmount = Number.parseFloat(String(values.amount ?? "").trim());
    if (!Number.isFinite(parsedAmount)) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (isZeroAmount(parsedAmount) && !isEditing) {
      toast.error(partyType === "VENDOR" ? "Payment amount cannot be zero" : "Receipt amount cannot be zero");
      return;
    }
    const amount = absoluteAmount(parsedAmount);
    if (isReverse) {
      if (String(values.notes ?? "").trim().length < 3) {
        toast.error("Write a note saying what this money is for");
        return;
      }
      setIsSaving(true);
      setIsBusy(true);
      try {
        const response = await fetch("/api/advances/party-cash", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: partyType,
            partyId: values.personId,
            amount,
            paymentMethod: values.paymentMethod,
            accountId: values.accountId,
            date: formatDateForInput(date),
            notes: [String(values.notes ?? "").trim(), paidTo].filter(Boolean).join(" · "),
            chequeNumber: values.chequeNumber || null,
            mode: paymentMode
          })
        });
        if (!response.ok) {
          throw Error(await getErrorMessageFromResponse(response, "Failed to save"));
        }
        toast.success(partyType === "VENDOR" ? "Money received from vendor saved" : "Money given to customer saved");
        onOpenChange(false);
        router.refresh();
      } catch (error) {
        toast.error(getErrorMessage(error, "Failed to save"));
      } finally {
        setIsSaving(false);
        setIsBusy(false);
      }
      return;
    }
    if (purpose === "bill" && !values.transactionId) {
      toast.error(`Choose the ${partyType === "VENDOR" ? "purchase" : "sale"} this payment is for`);
      return;
    }
    if (purpose === "advance" && !isEditing && owedNow > 0 && enteredAmount <= owedNow) {
      toast.error(
        `${partyType === "VENDOR" ? "You still owe this vendor" : "This customer still owes"} ${formatCurrency(owedNow)}, so this money only reduces that and is not an advance. Choose "Old balance".`
      );
      return;
    }
    if (purpose === "advance" && String(values.notes ?? "").trim().length < 3) {
      toast.error("Write a note for the advance, e.g. Advance for Friday order");
      return;
    }
    if (createsAdvance && String(values.notes ?? "").trim().length < 3) {
      toast.error(`${formatCurrency(advancePart)} of this is an advance. Add a note saying what it is for.`);
      return;
    }
    setIsSaving(true);
    setIsBusy(true);
    try {
      const type = values.type || partyType;
      const dateValue = formatDateForInput(date);
      let paymentDateValue = dateValue || undefined;
      if (isEditing && initialData) {
        const originalDate = formatDateForInput(new Date(initialData.date));
        if (dateValue === originalDate) {
          paymentDateValue = undefined;
        }
      }
      const payload: Record<string, any> = {
        id: isEditing ? initialData?.id : undefined,
        date: paymentDateValue,
        amount,
        paymentMethod: values.paymentMethod,
        notes: paidTo && values.paymentMethod !== "ONLINE" ? [values.notes, paidTo].filter(Boolean).join(" · ") : values.notes,
        chequeNumber: values.chequeNumber || null,
        chequeBank: values.chequeBank || null,
        chequeClearDate: values.chequeClearingDate ? formatDateForInput(new Date(values.chequeClearingDate)) : null,
        onlineReference:
          (values.paymentMethod === "ONLINE" && [askTheirAccount ? theirAccount : "", values.onlineReference].filter(Boolean).join(" · ")) || null,
        transactionId: values.transactionId || null,
        mode: paymentMode
      };
      if (type === "VENDOR") {
        payload.vendorId = values.personId;
        payload.accountId = values.accountId;
      } else {
        payload.customerId = values.personId;
        payload.depositAccountId = values.accountId;
      }
      const response = await fetch(type === "VENDOR" ? "/api/payments/vendor" : "/api/payments/customer", {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to save transaction"));
      }
      toast.success(
        isEditing
          ? "Transaction updated successfully"
          : type === "VENDOR"
            ? "Payment recorded successfully"
            : "Receipt recorded successfully"
      );
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save transaction"));
    } finally {
      setIsSaving(false);
      setIsBusy(false);
    }
  };
  const personOptions =
    partyType === "VENDOR"
      ? vendors.map(vendor => ({
          value: vendor.id,
          label: `${vendor.personName}${vendor.companyName ? ` (${vendor.companyName})` : ""}`
        }))
      : customers.map(customer => ({
          value: customer.id,
          label: customer.name
        }));
  const accountOptions = settlementAccounts.map(account => ({
    value: account.id,
    label: formatAccountLabel({
      code: account.code || "",
      name: account.name,
      isActive: account.isActive
    })
  }));
  const title = isEditing
    ? partyType === "VENDOR"
      ? "Edit Payment to Vendor"
      : "Edit Money from Customer"
    : isReverse
      ? partyType === "VENDOR"
        ? "Receive from Vendor"
        : "Give to Customer"
      : partyType === "VENDOR"
        ? "Pay a Vendor"
        : "Receive from Customer";
  const description = isEditing
    ? partyType === "VENDOR"
      ? "Update payment details"
      : "Update receipt details"
    : isReverse
      ? partyType === "VENDOR"
        ? "Money coming in: a vendor gives you money, so you owe them more"
        : "Money going out: you give a customer money, so they owe you more"
      : partyType === "VENDOR"
        ? "Money going out: you pay a vendor or farm"
        : "Money coming in: a customer pays you";
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={
        <div className="flex items-center gap-2">
          {title}
          <span
            className={cn(
              "text-xs px-2 py-0.5 rounded-full font-medium border",
              getBusinessModeBadgeClassName(paymentMode)
            )}
          >
            {paymentMode}
          </span>
        </div>
      }
      description={description}
      maxWidth="md"
    >
      {isLoadingData ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-3">
            <LoaderCircle className="h-8 w-8 animate-spin mx-auto text-emerald-600" />
            <p className="text-sm text-muted-foreground">Loading payment data...</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
          <div className="space-y-4 flex-1 overflow-y-auto pb-6">
            <Tabs
              value={partyType}
              onValueChange={value => {
                if (!isEditing) {
                  setValue("type", value);
                  setReverse(false);
                  setValue("personId", "");
                  setValue("transactionId", "");
                  setSelectedTransaction(null);
                  setTransactionOptions([]);
                  setTransactionQuery("");
                }
              }}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 h-11">
                <TabsTrigger value="VENDOR" className="h-9" disabled={isEditing}>
                  Pay Vendor (Money Out)
                </TabsTrigger>
                <TabsTrigger value="CUSTOMER" className="h-9" disabled={isEditing}>
                  From Customer (Money In)
                </TabsTrigger>
              </TabsList>
            </Tabs>
            {canReverse && (
              <div className="grid grid-cols-2 gap-2">
                {[false, true].map(value => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => {
                      setReverse(value);
                      setPurpose("balance");
                      setValue("transactionId", "");
                      setSelectedTransaction(null);
                    }}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors",
                      reverse === value
                        ? value
                          ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30"
                          : "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30"
                        : "hover:bg-muted/50"
                    )}
                  >
                    {partyType === "VENDOR"
                      ? value
                        ? "Receive from Vendor"
                        : "Pay Vendor"
                      : value
                        ? "Give to Customer"
                        : "Receive from Customer"}
                    <div className="text-xs font-normal text-muted-foreground">
                      {partyType === "VENDOR"
                        ? value
                          ? "Vendor gives us money, we owe them more"
                          : "We pay, we owe them less"
                        : value
                          ? "We give money, they owe us more"
                          : "They pay, they owe us less"}
                    </div>
                  </button>
                ))}
              </div>
            )}
            {isReverse && personId && balanceAfterReverse !== null && enteredAmount > 0 && (
              <div className="text-xs rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 px-2 py-1.5">
                {"After this: "}
                <span className="font-semibold">
                  {balanceAfterReverse > 0.005
                    ? `${partyType === "VENDOR" ? "we owe them" : "they owe us"} ${formatCurrency(balanceAfterReverse)}`
                    : balanceAfterReverse < -0.005
                      ? `${partyType === "VENDOR" ? "our advance with them" : "their advance"} ${formatCurrency(Math.abs(balanceAfterReverse))}`
                      : "settled"}
                </span>
                {" (now "}
                {formatCurrency(Math.abs(Number(partyBalance)))}
                {Number(partyBalance) < -0.005 ? " advance)" : ")"}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal h-11",
                        !date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date ? format(date, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={selected => selected && setDate(selected)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label>Amount (PKR) *</Label>
                  {personId && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {partyBalanceStatus === "PAYABLE"
                          ? "We owe them:"
                          : partyBalanceStatus === "RECEIVABLE"
                            ? "They owe us:"
                            : partyBalanceStatus === "SETTLED"
                              ? "Balance:"
                              : "Their advance:"}
                      </span>
                      {isLoadingBalance ? (
                        <Skeleton className="h-4 w-16" />
                      ) : (
                        <span
                          className={cn(
                            "text-xs font-bold",
                            partyBalanceStatus === "SETTLED"
                              ? "text-muted-foreground"
                              : partyBalanceStatus === "PAYABLE" || partyBalanceStatus === "RECEIVABLE"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-blue-600 dark:text-blue-400"
                          )}
                        >
                          {partyBalance !== null && (
                            <>
                              {formatCurrency(Math.abs(partyBalance))}
                              <span className="ml-0.5 text-[10px] text-muted-foreground">
                                {partyBalanceStatus === "SETTLED" ? "Settled" : ""}
                              </span>
                            </>
                          )}
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 -mr-1"
                        onClick={() => fetchPartyBalance(true)}
                        disabled={isLoadingBalance}
                      >
                        <RefreshCcw className={cn("h-3 w-3", isLoadingBalance && "animate-spin")} />
                      </Button>
                    </div>
                  )}
                </div>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  {...register("amount")}
                  className="h-11 font-mono text-lg"
                />
                {isNegativeAmount && (
                  <p className="text-xs text-muted-foreground">
                    {partyType === "VENDOR"
                      ? "Negative input is treated as a normal vendor payment amount. It still records money paid to the vendor and can create an advance to vendor."
                      : "Negative input is treated as a normal customer receipt amount. It still records money received from the customer and can create an advance from customer."}
                  </p>
                )}
                {createsAdvance && purpose !== "advance" && (
                  <p className="text-xs rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 px-2 py-1.5">
                    <span className="font-semibold">{formatCurrency(advancePart)}</span>
                    {partyType === "VENDOR"
                      ? " of this is more than you owe this vendor and will be kept as an advance paid to them. Add a note below. Only an admin can pay a vendor in advance."
                      : " of this is more than the customer owes and will be kept as their advance. Add a note below."}
                    {" It can be used later with \"Use advance\" on a "}
                    {partyType === "VENDOR" ? "purchase." : "sale."}
                  </p>
                )}
                {isEditing && (
                  <p className="text-xs text-muted-foreground">
                    {"Enter "}
                    <span className="font-medium">0</span>
                    {" only if you need to remove this"} {partyType === "VENDOR" ? "payment" : "receipt"}
                    {" entry and its accounting effect."}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <Label>
                  {partyType === "VENDOR" ? "Select Vendor" : "Select Customer"}
                  {" *"}
                </Label>
                <Command
                  value={personId}
                  onValueChange={value => {
                    setValue("personId", value);
                    if (allocationType !== "direct") {
                      setValue("transactionId", "");
                      setSelectedTransaction(null);
                      setTransactionOptions([]);
                      setTransactionQuery("");
                    }
                  }}
                  options={personOptions}
                  placeholder={`Search ${partyType === "VENDOR" ? "vendor" : "customer"}...`}
                  searchPlaceholder="Type to search..."
                  disabled={allocationType === "direct"}
                />
                {allocationType === "direct" && (
                  <p className="text-xs text-muted-foreground">
                    {"This party is locked because the payment originates from its linked "}
                    {partyType === "VENDOR" ? "purchase" : "sale"}
                    {" record."}
                  </p>
                )}
              </div>
              {/* "Why are they paying?" (Old balance / Advance) was removed: advances now live in Advance Khata.
                  Money above the balance due still becomes an advance automatically (see the blue note above). */}
              {purpose === "bill" && selectedTransaction && (
                <div className="rounded-xl border bg-muted/30 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-semibold text-sm">{selectedTransaction.summary.number}</div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(selectedTransaction.summary.date), "dd MMM yyyy")}
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">{selectedTransaction.summary.partyName}</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-muted-foreground">Weight</span>
                      <div className="font-semibold text-foreground">
                        {selectedTransaction.summary.weightKg.toFixed(3)}
                        {" KG"}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Document Total</span>
                      <div className="font-semibold text-foreground">
                        {formatCurrency(selectedTransaction.summary.amount)}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Outstanding</span>
                      <div
                        className={cn(
                          "font-semibold",
                          Math.abs(selectedTransaction.summary.remainingAmount) < AMOUNT_TOLERANCE
                            ? "text-muted-foreground"
                            : selectedTransaction.summary.remainingAmount > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-blue-600 dark:text-blue-400"
                        )}
                      >
                        {Math.abs(selectedTransaction.summary.remainingAmount) < AMOUNT_TOLERANCE
                          ? "Settled"
                          : selectedTransaction.summary.remainingAmount > 0
                            ? formatCurrency(selectedTransaction.summary.remainingAmount)
                            : `Advance ${formatCurrency(Math.abs(selectedTransaction.summary.remainingAmount))}`}
                      </div>
                    </div>
                  </div>
                  {allocationType === "direct" && (
                    <p className="text-xs text-muted-foreground">
                      This link is managed by the original {partyType === "VENDOR" ? "purchase" : "sale"}
                      {" entry and cannot be reassigned from this dialog."}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Paid by</Label>
                <Command
                  value={paymentMethod}
                  onValueChange={value => setValue("paymentMethod", value)}
                  options={[
                    {
                      value: "CASH",
                      label: "Cash"
                    },
                    {
                      value: "BANK",
                      label: "Bank Transfer"
                    },
                    {
                      value: "CHEQUE",
                      label: "Cheque"
                    },
                    {
                      value: "ONLINE",
                      label: "Online Payment"
                    }
                  ]}
                  placeholder="Select payment method"
                  searchPlaceholder="Search methods..."
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                {partyType === "VENDOR" ? "Paid from" : "Received in"}
                {paymentMethod === "CASH" ? " (cash account)" : " (bank account)"}
                {" *"}
              </Label>
              <Command
                value={accountId}
                onValueChange={value => setValue("accountId", value)}
                options={accountOptions}
                placeholder={paymentMethod === "CASH" ? "Select cash account" : "Select bank account"}
                searchPlaceholder="Search accounts..."
                emptyText={
                  paymentMethod === "CASH"
                    ? "No active cash accounts available."
                    : "No active bank accounts available. Ask the first admin to add one in Settings."
                }
                wrapOptions
              />
            </div>
            {paymentMethod === "CHEQUE" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Cheque Number</Label>
                  <Input {...register("chequeNumber")} placeholder="Cheque #" className="h-11" />
                </div>
                <div className="space-y-2">
                  <Label>Bank Name</Label>
                  <Input {...register("chequeBank")} placeholder="Bank name" className="h-11" />
                </div>
                <div className="space-y-2">
                  <Label>Clearing Date</Label>
                  <DatePicker
                    date={chequeClearingDate ? new Date(chequeClearingDate) : undefined}
                    onDateChange={clearingDate =>
                      setValue("chequeClearingDate", clearingDate ? format(clearingDate, "yyyy-MM-dd") : "")
                    }
                    placeholder="Pick a clearing date"
                  />
                </div>
              </div>
            )}
            {askTheirAccount && (
              <TheirAccountPicker
                partyType={partyType === "VENDOR" ? "VENDOR" : "CUSTOMER"}
                partyId={personId}
                method={paymentMethod}
                onChange={setTheirAccount}
                mode={paymentMode}
                required={weGive}
                label={
                  weGive
                    ? `Pay to ${partyType === "VENDOR" ? "vendor" : "customer"}'s account`
                    : `Received from ${partyType === "VENDOR" ? "vendor" : "customer"}'s account (optional)`
                }
              />
            )}
            {paymentMethod === "ONLINE" && (
              <div className="space-y-2">
                <Label>Reference Number</Label>
                <Input {...register("onlineReference")} placeholder="Transaction reference" className="h-11" />
              </div>
            )}
            <div className="space-y-2">
              <Label>{isReverse ? "Note * (what is this money for?)" : createsAdvance || purpose === "advance" ? "Note * (what is the advance for?)" : "Note (optional)"}</Label>
              <Textarea
                {...register("notes")}
                placeholder={isReverse ? "e.g. Advance given for 2000 birds" : createsAdvance || purpose === "advance" ? "e.g. Advance for 500 kg on 15 Dec" : "Optional notes..."}
                className="resize-none"
                rows={3}
              />
            </div>
          </div>
          <div className="sticky bottom-0 flex gap-3 px-6 py-4 bg-background border-t mt-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-11"
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className={cn(
                "flex-1 h-11 text-white",
                partyType === "VENDOR"
                  ? "bg-linear-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700"
                  : "bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
              )}
              disabled={isSaving}
            >
              {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : isReverse ? (partyType === "VENDOR" ? "Save Money Received" : "Save Money Given") : partyType === "VENDOR" ? "Save Payment" : "Save Money Received"}
            </Button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
