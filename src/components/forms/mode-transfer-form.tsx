import { format } from "date-fns";
import { ArrowRightLeft, RefreshCcw, XIcon, LoaderCircle } from "lucide-react";
import { useState, useRef, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Command } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import {
  getActiveBusinessModeOptions,
  getBusinessModeBadgeClassName,
  getBusinessModeDisplayLabel
} from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { formatAccountLabel } from "@/lib/payment-method";
import { formatCurrency, cn } from "@/lib/utils";
function formatSignedBalance(balance) {
  if (balance == null) {
    return "—";
  } else {
    return `${formatCurrency(Math.abs(balance))} ${balance >= 0 ? "Dr" : "Cr"}`;
  }
}
function pickOtherMode(currentMode, modes) {
  return modes.find(mode => mode !== currentMode) || modes[0] || "";
}
const EMPTY_PARTY_BALANCE = {
  balance: null,
  status: null,
  loading: false
};
export function ModeTransferForm({
  open,
  onOpenChange,
  accounts,
  customers = [],
  vendors = [],
  mode,
  initialData = null,
  readOnly = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  accounts?: any;
  customers?: any[];
  vendors?: any[];
  mode?: string;
  initialData?: any;
  readOnly?: boolean;
}) {
  var partyBalanceValue;
  var partyBalanceStatus;
  const router = useRouter();
  const { mode: contextMode } = useBusinessMode();
  const activeModeOptions = getActiveBusinessModeOptions();
  const activeModes = activeModeOptions.map(option => option.value);
  const currentMode = mode || contextMode;
  const defaultTargetMode = pickOtherMode(currentMode, activeModes);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [date, setDate] = useState(new Date());
  const [fromModeBalances, setFromModeBalances] = useState({
    data: null,
    loading: false
  });
  const [toModeBalances, setToModeBalances] = useState({
    data: null,
    loading: false
  });
  const [targetPartyBalance, setTargetPartyBalance] = useState(EMPTY_PARTY_BALANCE);
  const [originalTransfer, setOriginalTransfer] = useState(null);
  const balanceRequestIds = useRef({
    from: 0,
    to: 0
  });
  const partyBalanceRequestId = useRef(0);
  const isEditing = !!initialData?.id;
  const { register, handleSubmit, reset, watch, setValue } = useForm<any>({
    defaultValues: {
      fromMode: currentMode,
      toMode: defaultTargetMode,
      targetPartyType: "CUSTOMER",
      targetPartyId: "",
      fromAccountId: "",
      toAccountId: "",
      amount: "",
      notes: ""
    }
  });
  const fromMode = watch("fromMode");
  const toMode = watch("toMode");
  const targetPartyType = watch("targetPartyType") || "CUSTOMER";
  const targetPartyId = watch("targetPartyId");
  const fromAccountId = watch("fromAccountId");
  const toAccountId = watch("toAccountId");
  const dateValue = formatDateForInput(date);
  const selectableAccounts = useMemo(
    () =>
      accounts.filter(
        account => account.isActive !== false || account.id === fromAccountId || account.id === toAccountId
      ),
    [accounts, fromAccountId, toAccountId]
  );
  const accountOptions = useMemo(
    () =>
      selectableAccounts.map(account => ({
        value: account.id,
        label: formatAccountLabel(account)
      })),
    [selectableAccounts]
  );
  const modeOptions = useMemo(
    () =>
      activeModeOptions.map(option => ({
        value: option.value,
        label: `${option.label} (${option.value})`
      })),
    [activeModeOptions]
  );
  const targetPartyOptions = useMemo(
    () =>
      toMode
        ? targetPartyType === "VENDOR"
          ? vendors
              .filter(vendor => vendor.mode === toMode)
              .map(vendor => ({
                value: vendor.id,
                label: vendor.companyName ? `${vendor.personName} (${vendor.companyName})` : vendor.personName
              }))
          : customers
              .filter(customer => customer.mode === toMode)
              .map(customer => ({
                value: customer.id,
                label: customer.name
              }))
        : [],
    [customers, targetPartyType, toMode, vendors]
  );
  const resetForm = () => {
    reset({
      fromMode: currentMode,
      toMode: defaultTargetMode,
      targetPartyType: "CUSTOMER",
      targetPartyId: "",
      fromAccountId: "",
      toAccountId: "",
      amount: "",
      notes: ""
    });
    setDate(new Date());
    setFromModeBalances({
      data: null,
      loading: false
    });
    setToModeBalances({
      data: null,
      loading: false
    });
    setTargetPartyBalance(EMPTY_PARTY_BALANCE);
    setOriginalTransfer(null);
  };
  const fetchModeBalances = async (side: "from" | "to", selectedMode?: string, silent = false) => {
    const modeValue = selectedMode || (side === "from" ? fromMode : toMode);
    if (!modeValue) {
      if (side === "from") {
        setFromModeBalances({
          data: null,
          loading: false
        });
      } else {
        setToModeBalances({
          data: null,
          loading: false
        });
      }
      return;
    }
    const requestId = balanceRequestIds.current[side] + 1;
    balanceRequestIds.current[side] = requestId;
    if (side === "from") {
      setFromModeBalances(previous => ({
        ...previous,
        loading: true
      }));
    } else {
      setToModeBalances(previous => ({
        ...previous,
        loading: true
      }));
    }
    try {
      const params = new URLSearchParams({
        mode: modeValue
      });
      if (dateValue) {
        params.set("asOfDate", dateValue);
      }
      const response = await fetch(`/api/liquid-funds?${params.toString()}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch liquid account balances"));
      }
      const data = await response.json();
      if (balanceRequestIds.current[side] !== requestId) {
        return;
      }
      const nextState = {
        data: {
          cashBalance: Number(data.cashBalance || 0),
          bankBalance: Number(data.bankBalance || 0),
          liquidBalance: Number(data.liquidBalance || 0),
          accounts: Array.isArray(data.accounts) ? data.accounts : []
        },
        loading: false
      };
      if (side === "from") {
        setFromModeBalances(nextState);
      } else {
        setToModeBalances(nextState);
      }
    } catch (error) {
      if (balanceRequestIds.current[side] !== requestId) {
        return;
      }
      if (side === "from") {
        setFromModeBalances({
          data: null,
          loading: false
        });
      } else {
        setToModeBalances({
          data: null,
          loading: false
        });
      }
      console.error(`Failed to fetch ${side} mode liquid balances`, error);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh liquid balances"));
      }
    }
  };
  const fetchTargetPartyBalance = async (silent = false) => {
    if (!targetPartyId || !toMode) {
      setTargetPartyBalance(EMPTY_PARTY_BALANCE);
      return;
    }
    const requestId = partyBalanceRequestId.current + 1;
    partyBalanceRequestId.current = requestId;
    setTargetPartyBalance(previous => ({
      ...previous,
      loading: true
    }));
    try {
      const params = new URLSearchParams({
        entityId: targetPartyId,
        type: targetPartyType,
        mode: toMode
      });
      const response = await fetch(`/api/ledger/balance?${params.toString()}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch party balance"));
      }
      const data = await response.json();
      if (partyBalanceRequestId.current !== requestId) {
        return;
      }
      const balance = Number(data.balance ?? 0);
      setTargetPartyBalance({
        balance: Number.isFinite(balance) ? balance : 0,
        status: typeof data.status == "string" ? data.status : null,
        loading: false
      });
    } catch (error) {
      if (partyBalanceRequestId.current !== requestId) {
        return;
      }
      setTargetPartyBalance({
        balance: null,
        status: null,
        loading: false
      });
      console.error("Failed to fetch target party balance", error);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh party balance"));
      }
    }
  };
  useEffect(() => {
    if (open) {
      (async () => {
        if (!initialData?.id) {
          return resetForm();
        }
        setIsLoadingDetails(true);
        setOriginalTransfer(null);
        try {
          const response = await fetch(`/api/mode-transfers/${initialData.id}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch mode transfer details"));
          }
          const data = await response.json();
          const loadedDate = data.date ? new Date(data.date) : new Date();
          setValue("fromMode", data.fromMode || currentMode);
          setValue("toMode", data.toMode || defaultTargetMode);
          setValue("targetPartyType", data.targetPartyType === "VENDOR" ? "VENDOR" : "CUSTOMER");
          setValue("targetPartyId", data.targetPartyId || "");
          setValue("fromAccountId", data.fromAccountId || "");
          setValue("toAccountId", data.toAccountId || "");
          setValue("amount", String(data.amount ?? ""));
          setValue("notes", data.notes || "");
          setDate(loadedDate);
          setOriginalTransfer({
            amount: Number(data.amount || 0),
            fromMode: data.fromMode || currentMode,
            fromAccountId: data.fromAccountId || "",
            transferDate: formatDateForInput(loadedDate) || ""
          });
        } catch (error) {
          setOriginalTransfer(null);
          toast.error(getErrorMessage(error, "Could not load mode transfer details"));
        } finally {
          setIsLoadingDetails(false);
        }
      })();
    }
  }, [open, initialData, currentMode, defaultTargetMode, reset, setValue]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      if (!fromMode && activeModes.length > 0) {
        setValue("fromMode", currentMode);
        return;
      }
      if (!toMode && activeModes.length > 1) {
        setValue("toMode", pickOtherMode(fromMode, activeModes));
        return;
      }
      if (fromMode && toMode && fromMode === toMode && activeModes.length > 1) {
        const otherMode = pickOtherMode(fromMode, activeModes);
        if (otherMode && otherMode !== toMode) {
          setValue("toMode", otherMode);
        }
      }
    }
  }, [activeModes, currentMode, isLoadingDetails, fromMode, open, setValue, toMode]);
  useEffect(() => {
    if (
      !!open &&
      !isLoadingDetails &&
      !!targetPartyId &&
      !targetPartyOptions.some(option => option.value === targetPartyId)
    ) {
      setValue("targetPartyId", "");
      setTargetPartyBalance(EMPTY_PARTY_BALANCE);
    }
  }, [isLoadingDetails, open, setValue, targetPartyId, targetPartyOptions]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      fetchTargetPartyBalance();
    }
  }, [isLoadingDetails, open, targetPartyId, targetPartyType, toMode]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      fetchModeBalances("from");
    }
  }, [dateValue, isLoadingDetails, fromMode, open]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      fetchModeBalances("to");
    }
  }, [dateValue, isLoadingDetails, open, toMode]);
  const fromAccountBalance = useMemo(
    () => fromModeBalances.data?.accounts.find(account => account.id === fromAccountId)?.balance ?? null,
    [fromAccountId, fromModeBalances.data]
  );
  const toAccountBalance = useMemo(
    () => toModeBalances.data?.accounts.find(account => account.id === toAccountId)?.balance ?? null,
    [toAccountId, toModeBalances.data]
  );
  const reusableAmount = useMemo(
    () =>
      isEditing &&
      originalTransfer &&
      originalTransfer.fromMode === fromMode &&
      originalTransfer.fromAccountId === fromAccountId &&
      dateValue &&
      originalTransfer.transferDate &&
      !(dateValue < originalTransfer.transferDate) &&
      originalTransfer.amount > 0
        ? originalTransfer.amount
        : 0,
    [dateValue, originalTransfer, fromAccountId, fromMode, isEditing]
  );
  const availableAmount = useMemo(
    () => (fromAccountBalance == null ? null : Math.max(0, fromAccountBalance + reusableAmount)),
    [reusableAmount, fromAccountBalance]
  );
  const canSubmit =
    !readOnly &&
    !isSaving &&
    !fromModeBalances.loading &&
    !!fromAccountId &&
    availableAmount !== null &&
    availableAmount > 0;
  const onSubmit = async values => {
    if (readOnly) {
      return;
    }
    if (activeModes.length < 2) {
      toast.error("At least two active modes are required");
      return;
    }
    if (!values.fromMode || !values.toMode) {
      toast.error("Please select both sender and receiver modes");
      return;
    }
    if (values.fromMode === values.toMode) {
      toast.error("Sender and receiver modes must be different");
      return;
    }
    if (!values.fromAccountId || !values.toAccountId) {
      toast.error("Please select both sender and receiver accounts");
      return;
    }
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Transfer amount must be greater than zero");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(
        isEditing && initialData?.id ? `/api/mode-transfers/${initialData.id}` : "/api/mode-transfers",
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            fromMode: values.fromMode,
            toMode: values.toMode,
            targetPartyType: values.targetPartyId ? values.targetPartyType : null,
            targetPartyId: values.targetPartyId || null,
            fromAccountId: values.fromAccountId,
            toAccountId: values.toAccountId,
            amount,
            date: formatDateForInput(date),
            notes: values.notes || null
          })
        }
      );
      if (!response.ok) {
        throw Error(
          await getErrorMessageFromResponse(
            response,
            isEditing ? "Failed to update mode transfer" : "Failed to record mode transfer"
          )
        );
      }
      toast.success(isEditing ? "Mode transfer updated successfully" : "Mode transfer recorded successfully");
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(
        getErrorMessage(error, isEditing ? "Failed to update mode transfer" : "Failed to record mode transfer")
      );
    } finally {
      setIsSaving(false);
    }
  };
  const title = (
    <div className="flex flex-wrap items-center gap-2">
      {readOnly && isEditing
        ? "View Transfer Between Modes"
        : isEditing
          ? "Edit Transfer Between Modes"
          : "Transfer Between Modes"}
      {fromMode ? (
        <span
          className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(fromMode))}
        >
          {fromMode}
        </span>
      ) : null}
      <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
      {toMode ? (
        <span
          className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(toMode))}
        >
          {toMode}
        </span>
      ) : null}
    </div>
  );
  if (activeModes.length < 2) {
    return (
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
        title="Transfer Between Modes"
        description="Cross-mode transfers become available when at least two business modes are active."
        maxWidth="md"
      >
        <div className="space-y-4 pb-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            Activate at least two business modes in your environment before using this dialog.
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </Drawer>
    );
  } else {
    return (
      <Drawer
        open={open}
        onOpenChange={nextOpen => {
          onOpenChange(nextOpen);
          if (!nextOpen) {
            resetForm();
          }
        }}
        title={title}
        description={
          readOnly && isEditing
            ? "Review the linked transfer recorded across the sender and receiver modes."
            : isEditing
              ? "Update the linked transfer so both modes remain balanced and synchronized."
              : "Record a linked transfer that credits the sender mode and debits the receiver mode with matching settlement entries."
        }
        maxWidth="xl"
      >
        {isLoadingDetails ? (
          <div className="space-y-4 pb-6">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pb-6">
            <div className="space-y-2">
              <Label>Transfer Date</Label>
              <DatePicker
                date={date}
                onDateChange={selected => setDate(selected || new Date())}
                placeholder="Pick a transfer date"
                disabled={isSaving || readOnly}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="space-y-4 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/10">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Sender Mode</p>
                    <p className="text-xs text-muted-foreground">Cash or bank that will be reduced.</p>
                  </div>
                  {fromMode ? (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
                        getBusinessModeBadgeClassName(fromMode)
                      )}
                    >
                      {getBusinessModeDisplayLabel(fromMode)}
                    </span>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label>Transfer From Mode</Label>
                  <Command
                    value={fromMode}
                    onValueChange={value => setValue("fromMode", value)}
                    options={modeOptions}
                    placeholder="Select sender mode"
                    searchPlaceholder="Search modes..."
                    emptyText="No active modes available."
                    disabled={isSaving || readOnly}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Cash</p>
                    {fromModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(fromModeBalances.data?.cashBalance || 0)}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Bank</p>
                    {fromModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(fromModeBalances.data?.bankBalance || 0)}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2 sm:col-span-2">
                    <p className="text-xs text-muted-foreground">Total Liquid</p>
                    {fromModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(fromModeBalances.data?.liquidBalance || 0)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Transfer From Account</Label>
                    {fromAccountId ? (
                      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                        <span className="text-xs text-muted-foreground">Balance:</span>
                        {fromModeBalances.loading ? (
                          <Skeleton className="h-4 w-20" />
                        ) : (
                          <span className="min-w-0 break-all text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {formatSignedBalance(fromAccountBalance)}
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 -mr-1"
                          onClick={() => fetchModeBalances("from", undefined, true)}
                          disabled={fromModeBalances.loading || readOnly}
                        >
                          <RefreshCcw className={cn("h-3 w-3", fromModeBalances.loading && "animate-spin")} />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <Command
                    value={fromAccountId}
                    onValueChange={value => setValue("fromAccountId", value)}
                    options={accountOptions}
                    placeholder="Select sender account"
                    searchPlaceholder="Search accounts..."
                    emptyText="No liquid accounts available."
                    wrapOptions
                    disabled={isSaving || readOnly}
                  />
                </div>
              </div>
              <div className="space-y-4 rounded-xl border border-blue-200/70 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/10">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">Receiver Mode</p>
                    <p className="text-xs text-muted-foreground">Cash or bank that will be increased.</p>
                  </div>
                  {toMode ? (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
                        getBusinessModeBadgeClassName(toMode)
                      )}
                    >
                      {getBusinessModeDisplayLabel(toMode)}
                    </span>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label>Transfer To Mode</Label>
                  <Command
                    value={toMode}
                    onValueChange={value => {
                      setValue("toMode", value);
                      setValue("targetPartyId", "");
                      setTargetPartyBalance(EMPTY_PARTY_BALANCE);
                    }}
                    options={modeOptions.filter(option => option.value !== fromMode)}
                    placeholder="Select receiver mode"
                    searchPlaceholder="Search modes..."
                    emptyText="No other active modes available."
                    disabled={isSaving || readOnly}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Target Party (Optional)</Label>
                    {targetPartyId && !readOnly ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          setValue("targetPartyId", "");
                          setTargetPartyBalance(EMPTY_PARTY_BALANCE);
                        }}
                        disabled={isSaving}
                        aria-label="Clear target party"
                      >
                        <XIcon className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                  <Tabs
                    value={targetPartyType}
                    onValueChange={value => {
                      setValue("targetPartyType", value);
                      setValue("targetPartyId", "");
                      setTargetPartyBalance(EMPTY_PARTY_BALANCE);
                    }}
                    className="w-full"
                  >
                    <TabsList className="grid h-10 w-full grid-cols-2">
                      <TabsTrigger value="CUSTOMER" disabled={isSaving || readOnly} className="h-8">
                        Customer
                      </TabsTrigger>
                      <TabsTrigger value="VENDOR" disabled={isSaving || readOnly} className="h-8">
                        Vendor
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Command
                    value={targetPartyId}
                    onValueChange={value => setValue("targetPartyId", value)}
                    options={targetPartyOptions}
                    placeholder={
                      toMode
                        ? `Select ${targetPartyType === "CUSTOMER" ? "customer" : "vendor"} from ${getBusinessModeDisplayLabel(toMode)}`
                        : "Select receiver mode first"
                    }
                    searchPlaceholder={`Search ${targetPartyType === "CUSTOMER" ? "customers" : "vendors"}...`}
                    emptyText={`No active ${targetPartyType === "CUSTOMER" ? "customers" : "vendors"} found in ${toMode ? getBusinessModeDisplayLabel(toMode) : "receiver mode"}.`}
                    wrapOptions
                    disabled={isSaving || readOnly || !toMode}
                  />
                  {targetPartyId ? (
                    <div className="rounded-lg border bg-background/80 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Current Balance</p>
                          {targetPartyBalance.loading ? (
                            <Skeleton className="mt-2 h-5 w-32" />
                          ) : (
                            <p
                              className={cn(
                                "mt-1 break-all text-sm leading-tight font-semibold tabular-nums",
                                ((partyBalanceValue = targetPartyBalance.balance),
                                (partyBalanceStatus = targetPartyBalance.status),
                                partyBalanceValue === null ||
                                Math.abs(partyBalanceValue) < 0.005 ||
                                partyBalanceStatus === "SETTLED"
                                  ? "text-muted-foreground"
                                  : (
                                        targetPartyType === "CUSTOMER"
                                          ? partyBalanceStatus === "ADVANCE_FROM_CUSTOMER" || partyBalanceValue < 0
                                          : partyBalanceStatus === "ADVANCE_TO_VENDOR" || partyBalanceValue < 0
                                      )
                                    ? "text-blue-600 dark:text-blue-400"
                                    : "text-amber-700 dark:text-amber-400")
                              )}
                            >
                              {(function (balance, status, partyType) {
                                if (balance === null) {
                                  return "No balance loaded";
                                }
                                if (Math.abs(balance) < 0.005 || status === "SETTLED") {
                                  return `${formatCurrency(0)} Settled`;
                                }
                                const formatted = formatCurrency(Math.abs(balance));
                                if (partyType === "CUSTOMER") {
                                  if (status === "ADVANCE_FROM_CUSTOMER" || balance < 0) {
                                    return `${formatted} Advance`;
                                  } else {
                                    return `${formatted} Receivable`;
                                  }
                                } else if (status === "ADVANCE_TO_VENDOR" || balance < 0) {
                                  return `${formatted} Advance`;
                                } else {
                                  return `${formatted} Payable`;
                                }
                              })(targetPartyBalance.balance, targetPartyBalance.status, targetPartyType)}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => fetchTargetPartyBalance(true)}
                          disabled={isSaving || targetPartyBalance.loading || !targetPartyId || !toMode}
                          aria-label="Refresh target party balance"
                        >
                          <RefreshCcw className={cn("h-4 w-4", targetPartyBalance.loading && "animate-spin")} />
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Cash</p>
                    {toModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(toModeBalances.data?.cashBalance || 0)}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2">
                    <p className="text-xs text-muted-foreground">Bank</p>
                    {toModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(toModeBalances.data?.bankBalance || 0)}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 rounded-lg border bg-background/80 px-3 py-2 sm:col-span-2">
                    <p className="text-xs text-muted-foreground">Total Liquid</p>
                    {toModeBalances.loading ? (
                      <Skeleton className="mt-2 h-5 w-full" />
                    ) : (
                      <p className="mt-1 break-all text-sm leading-tight font-semibold tabular-nums">
                        {formatCurrency(toModeBalances.data?.liquidBalance || 0)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Transfer To Account</Label>
                    {toAccountId ? (
                      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                        <span className="text-xs text-muted-foreground">Balance:</span>
                        {toModeBalances.loading ? (
                          <Skeleton className="h-4 w-20" />
                        ) : (
                          <span className="min-w-0 break-all text-xs font-bold text-blue-600 dark:text-blue-400">
                            {formatSignedBalance(toAccountBalance)}
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 -mr-1"
                          onClick={() => fetchModeBalances("to", undefined, true)}
                          disabled={toModeBalances.loading || readOnly}
                        >
                          <RefreshCcw className={cn("h-3 w-3", toModeBalances.loading && "animate-spin")} />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <Command
                    value={toAccountId}
                    onValueChange={value => setValue("toAccountId", value)}
                    options={accountOptions}
                    placeholder="Select receiver account"
                    searchPlaceholder="Search accounts..."
                    emptyText="No liquid accounts available."
                    wrapOptions
                    disabled={isSaving || readOnly}
                  />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label>Amount</Label>
                {fromAccountId ? (
                  <div className="flex items-center gap-3">
                    {fromModeBalances.loading ? (
                      <Skeleton className="h-4 w-28" />
                    ) : availableAmount !== null ? (
                      <span className="text-xs text-muted-foreground">
                        {"Max Available: "}
                        {formatCurrency(availableAmount)}
                      </span>
                    ) : null}
                    {readOnly ? null : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-auto px-0 py-0 text-xs font-semibold text-emerald-700 hover:bg-transparent hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                        onClick={() => {
                          if (availableAmount !== null) {
                            setValue("amount", availableAmount.toFixed(2).replace(/\.?0+$/, ""), {
                              shouldDirty: true
                            });
                          }
                        }}
                        disabled={!canSubmit}
                      >
                        Max
                      </Button>
                    )}
                  </div>
                ) : null}
              </div>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                className="h-11"
                {...register("amount")}
                disabled={isSaving || readOnly}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                {...register("notes")}
                placeholder="Reason for the cross-mode transfer"
                className="min-h-24 resize-none"
                disabled={isSaving || readOnly}
              />
            </div>
            <div className="rounded-lg border border-muted/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
              <p>
                {"This "}
                {isEditing ? "updates" : "creates"}
                {" two linked journal entries on "}
                {format(date, "dd MMM yyyy")}: the sender mode credits its selected liquid account and records an
                inter-mode receivable, while the receiver mode debits its selected liquid account and records an
                inter-mode payable.
              </p>
            </div>
            <div className="sticky bottom-0 flex gap-3 border-t bg-background px-0 pt-4">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1"
                onClick={() => {
                  resetForm();
                  onOpenChange(false);
                }}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type={readOnly ? "button" : "submit"}
                className="h-11 flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                disabled={isSaving}
                onClick={readOnly ? () => onOpenChange(false) : undefined}
              >
                {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                {readOnly ? "Close" : isEditing ? "Save Changes" : "Record Transfer"}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    );
  }
}
