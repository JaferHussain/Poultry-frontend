import { RefreshCcw, LoaderCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { isZeroAmount } from "@/lib/accounting/amounts";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { formatAccountLabel } from "@/lib/payment-method";
import { cn, formatCurrency } from "@/lib/utils";
export function OwnerWithdrawalForm({
  open,
  onOpenChange,
  accounts,
  mode,
  initialData = null,
  readOnly = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  accounts?: any;
  mode?: string;
  initialData?: any;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const { mode: contextMode } = useBusinessMode();
  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [date, setDate] = useState(new Date());
  const [balanceInfo, setBalanceInfo] = useState({
    balance: null,
    loading: false
  });
  const balanceRequestId = useRef(0);
  const isEditing = !!initialData?.id;
  const activeMode = mode || contextMode;
  const { register, handleSubmit, reset, watch, setValue } = useForm<any>({
    defaultValues: {
      accountId: "",
      amount: "",
      notes: ""
    }
  });
  const accountId = watch("accountId");
  const dateValue = formatDateForInput(date);
  const selectableAccounts = useMemo(
    () => accounts.filter(account => account.isActive !== false || account.id === accountId),
    [accounts, accountId]
  );
  const accountOptions = useMemo(
    () =>
      selectableAccounts.map(account => ({
        value: account.id,
        label: formatAccountLabel(account)
      })),
    [selectableAccounts]
  );
  const resetForm = () => {
    reset({
      accountId: "",
      amount: "",
      notes: ""
    });
    setDate(new Date());
    setBalanceInfo({
      balance: null,
      loading: false
    });
  };
  const fetchBalance = async (selectedAccountId?: string, silent = false) => {
    const targetAccountId = selectedAccountId || accountId;
    if (!targetAccountId) {
      setBalanceInfo({
        balance: null,
        loading: false
      });
      return;
    }
    const requestId = balanceRequestId.current + 1;
    balanceRequestId.current = requestId;
    setBalanceInfo(previous => ({
      ...previous,
      loading: true
    }));
    try {
      const params = new URLSearchParams({
        accountId: targetAccountId,
        mode: activeMode
      });
      if (dateValue) {
        params.set("asOfDate", dateValue);
      }
      const response = await fetch(`/api/accounts/balance?${params.toString()}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch account balance"));
      }
      const data = await response.json();
      if (balanceRequestId.current !== requestId) {
        return;
      }
      setBalanceInfo({
        balance: typeof data.balance == "number" ? data.balance : Number(data.balance || 0),
        loading: false
      });
    } catch (error) {
      if (balanceRequestId.current !== requestId) {
        return;
      }
      setBalanceInfo({
        balance: null,
        loading: false
      });
      console.error("Failed to fetch withdrawal account balance", error);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh account balance"));
      }
    }
  };
  useEffect(() => {
    if (open) {
      (async () => {
        if (!initialData?.id) {
          return resetForm();
        }
        setIsLoaded(true);
        try {
          const response = await fetch(`/api/owner-withdrawals/${initialData.id}?mode=${activeMode}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch owner withdrawal details"));
          }
          const data = await response.json();
          setValue("accountId", data.accountId || "");
          setValue("amount", String(data.amount ?? ""));
          setValue("notes", data.notes || "");
          setDate(data.date ? new Date(data.date) : new Date());
        } catch (error) {
          toast.error(getErrorMessage(error, "Could not load owner withdrawal details"));
        } finally {
          setIsLoaded(false);
        }
      })();
    }
  }, [open, initialData, activeMode, reset, setValue]);
  useEffect(() => {
    if (open && !isLoaded) {
      fetchBalance();
    }
  }, [open, isLoaded, accountId, dateValue, activeMode]);
  const onSubmit = async values => {
    if (readOnly) {
      return;
    }
    if (!values.accountId) {
      toast.error("Please select the cash or bank account");
      return;
    }
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error("Withdrawal amount cannot be negative");
      return;
    }
    if (isZeroAmount(amount) && !isEditing) {
      toast.error("Withdrawal amount must be greater than zero");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(
        isEditing && initialData?.id ? `/api/owner-withdrawals/${initialData.id}` : "/api/owner-withdrawals",
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            accountId: values.accountId,
            amount,
            date: formatDateForInput(date),
            notes: values.notes || null,
            mode: activeMode
          })
        }
      );
      if (!response.ok) {
        throw Error(
          await getErrorMessageFromResponse(
            response,
            isEditing ? "Failed to update owner withdrawal" : "Failed to record owner withdrawal"
          )
        );
      }
      toast.success(isEditing ? "Owner withdrawal updated successfully" : "Owner withdrawal recorded successfully");
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(
        getErrorMessage(error, isEditing ? "Failed to update owner withdrawal" : "Failed to record owner withdrawal")
      );
    } finally {
      setIsSaving(false);
    }
  };
  const title = (
    <div className="flex items-center gap-2">
      {readOnly && isEditing
        ? "View Owner Withdrawal"
        : isEditing
          ? "Edit Owner Withdrawal"
          : "Record Owner Withdrawal"}
      <span
        className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(activeMode))}
      >
        {activeMode}
      </span>
    </div>
  );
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
          ? "Review the owner withdrawal recorded against the selected cash or bank account."
          : isEditing
            ? "Update the owner withdrawal recorded against the selected cash or bank account."
            : "Record money taken out of the business by the owner. This reduces the selected cash or bank account and posts the offset to Owner Capital."
      }
      maxWidth="md"
    >
      {isLoaded ? (
        <div className="space-y-4 pb-6">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pb-6">
          <div className="space-y-2">
            <Label>Withdrawal Date</Label>
            <DatePicker
              date={date}
              onDateChange={selected => setDate(selected || new Date())}
              placeholder="Pick a withdrawal date"
              disabled={isSaving || readOnly}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Withdraw From</Label>
              {accountId && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Balance:</span>
                  {balanceInfo.loading ? (
                    <Skeleton className="h-4 w-16" />
                  ) : (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {balanceInfo.balance !== null && (
                        <>
                          {formatCurrency(Math.abs(balanceInfo.balance))}
                          <span className="ml-0.5 text-[10px] text-muted-foreground">
                            {balanceInfo.balance >= 0 ? "Dr" : "Cr"}
                          </span>
                        </>
                      )}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    onClick={() => fetchBalance(undefined, true)}
                    disabled={balanceInfo.loading || isSaving || readOnly}
                  >
                    <RefreshCcw className={balanceInfo.loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
                  </Button>
                </div>
              )}
            </div>
            <Command
              options={accountOptions}
              value={accountId}
              onValueChange={value => setValue("accountId", value)}
              placeholder="Select cash or bank account"
              searchPlaceholder="Search accounts..."
              emptyText="No cash or bank accounts found."
              disabled={isSaving || readOnly}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="withdrawal-amount">Amount</Label>
            <Input
              id="withdrawal-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="Enter withdrawal amount"
              disabled={isSaving || readOnly}
              {...register("amount")}
            />
            {isEditing && !readOnly && (
              <p className="text-xs text-muted-foreground">
                {"Enter "}
                <span className="font-medium">0</span>
                {" only if you need to remove this owner withdrawal and its accounting effect."}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="withdrawal-notes">Notes</Label>
            <Textarea
              id="withdrawal-notes"
              placeholder="Optional notes for this withdrawal"
              rows={4}
              disabled={isSaving || readOnly}
              {...register("notes")}
            />
          </div>
          <Button type="submit" className="w-full h-11" disabled={isSaving || isLoaded || readOnly}>
            {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            {readOnly ? "View Only" : isEditing ? "Update Owner Withdrawal" : "Save Owner Withdrawal"}
          </Button>
        </form>
      )}
    </Drawer>
  );
}
