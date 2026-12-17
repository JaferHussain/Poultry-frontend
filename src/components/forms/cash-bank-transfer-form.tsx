import { format } from "date-fns";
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
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { formatAccountLabel } from "@/lib/payment-method";
import { cn, formatCurrency } from "@/lib/utils";
export function CashBankTransferForm({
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
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [date, setDate] = useState(new Date());
  const [fromBalance, setFromBalance] = useState({
    balance: null,
    loading: false
  });
  const [toBalance, setToBalance] = useState({
    balance: null,
    loading: false
  });
  const balanceRequestIds = useRef({
    from: 0,
    to: 0
  });
  const isEditing = !!initialData?.id;
  const activeMode = mode || contextMode;
  const { register, handleSubmit, reset, watch, setValue } = useForm<any>({
    defaultValues: {
      fromAccountId: "",
      toAccountId: "",
      amount: "",
      notes: ""
    }
  });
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
  const fromOptions = useMemo(
    () =>
      selectableAccounts
        .filter(account => account.id !== toAccountId)
        .map(account => ({
          value: account.id,
          label: formatAccountLabel(account)
        })),
    [selectableAccounts, toAccountId]
  );
  const toOptions = useMemo(
    () =>
      selectableAccounts
        .filter(account => account.id !== fromAccountId)
        .map(account => ({
          value: account.id,
          label: formatAccountLabel(account)
        })),
    [selectableAccounts, fromAccountId]
  );
  const resetForm = () => {
    reset({
      fromAccountId: "",
      toAccountId: "",
      amount: "",
      notes: ""
    });
    setDate(new Date());
    setFromBalance({
      balance: null,
      loading: false
    });
    setToBalance({
      balance: null,
      loading: false
    });
  };
  const fetchBalance = async (side: "from" | "to", selectedAccountId?: string, silent = false) => {
    const accountId = selectedAccountId || (side === "from" ? fromAccountId : toAccountId);
    if (!accountId) {
      if (side === "from") {
        setFromBalance({
          balance: null,
          loading: false
        });
      } else {
        setToBalance({
          balance: null,
          loading: false
        });
      }
      return;
    }
    const requestId = balanceRequestIds.current[side] + 1;
    balanceRequestIds.current[side] = requestId;
    if (side === "from") {
      setFromBalance(previous => ({
        ...previous,
        loading: true
      }));
    } else {
      setToBalance(previous => ({
        ...previous,
        loading: true
      }));
    }
    try {
      const params = new URLSearchParams({
        accountId,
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
      if (balanceRequestIds.current[side] !== requestId) {
        return;
      }
      const nextBalance = {
        balance: typeof data.balance == "number" ? data.balance : Number(data.balance || 0),
        loading: false
      };
      if (side === "from") {
        setFromBalance(nextBalance);
      } else {
        setToBalance(nextBalance);
      }
    } catch (error) {
      if (balanceRequestIds.current[side] !== requestId) {
        return;
      }
      if (side === "from") {
        setFromBalance({
          balance: null,
          loading: false
        });
      } else {
        setToBalance({
          balance: null,
          loading: false
        });
      }
      console.error(`Failed to fetch ${side} account balance`, error);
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
        setIsLoadingDetails(true);
        try {
          const response = await fetch(`/api/cash-bank-transfers/${initialData.id}?mode=${activeMode}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch transfer details"));
          }
          const data = await response.json();
          setValue("fromAccountId", data.fromAccountId || "");
          setValue("toAccountId", data.toAccountId || "");
          setValue("amount", String(data.amount ?? ""));
          setValue("notes", data.notes || "");
          setDate(data.date ? new Date(data.date) : new Date());
        } catch (error) {
          toast.error(getErrorMessage(error, "Could not load transfer details"));
        } finally {
          setIsLoadingDetails(false);
        }
      })();
    }
  }, [open, initialData, activeMode, reset, setValue]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      fetchBalance("from");
    }
  }, [open, isLoadingDetails, fromAccountId, dateValue, activeMode]);
  useEffect(() => {
    if (open && !isLoadingDetails) {
      fetchBalance("to");
    }
  }, [open, isLoadingDetails, toAccountId, dateValue, activeMode]);
  const onSubmit = async values => {
    if (readOnly) {
      return;
    }
    if (!values.fromAccountId || !values.toAccountId) {
      toast.error("Please select both transfer accounts");
      return;
    }
    if (values.fromAccountId === values.toAccountId) {
      toast.error("Source and destination accounts must be different");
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
        isEditing && initialData?.id ? `/api/cash-bank-transfers/${initialData.id}` : "/api/cash-bank-transfers",
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            fromAccountId: values.fromAccountId,
            toAccountId: values.toAccountId,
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
            isEditing ? "Failed to update transfer" : "Failed to record transfer"
          )
        );
      }
      toast.success(isEditing ? "Transfer updated successfully" : "Transfer recorded successfully");
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, isEditing ? "Failed to update transfer" : "Failed to record transfer"));
    } finally {
      setIsSaving(false);
    }
  };
  const title = (
    <div className="flex items-center gap-2">
      {readOnly && isEditing
        ? "View Transfer Between Cash & Banks"
        : isEditing
          ? "Edit Transfer Between Cash & Banks"
          : "Transfer Between Cash & Banks"}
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
          ? "Review the existing internal movement between cash and bank accounts in the current business mode."
          : isEditing
            ? "Update the existing internal movement between cash and bank accounts in the current business mode."
            : "Record an internal movement between cash and bank accounts in the current business mode."
      }
      maxWidth="md"
    >
      {isLoadingDetails ? (
        <div className="space-y-4 pb-6">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Transfer From</Label>
                {fromAccountId && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Balance:</span>
                    {fromBalance.loading ? (
                      <Skeleton className="h-4 w-16" />
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {fromBalance.balance !== null && (
                          <>
                            {formatCurrency(Math.abs(fromBalance.balance))}
                            <span className="ml-0.5 text-[10px] text-muted-foreground">
                              {fromBalance.balance >= 0 ? "Dr" : "Cr"}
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
                      onClick={() => fetchBalance("from", undefined, true)}
                      disabled={fromBalance.loading || readOnly}
                    >
                      <RefreshCcw className={cn("h-3 w-3", fromBalance.loading && "animate-spin")} />
                    </Button>
                  </div>
                )}
              </div>
              <Command
                value={fromAccountId}
                onValueChange={value => setValue("fromAccountId", value)}
                options={fromOptions}
                placeholder="Select source account"
                searchPlaceholder="Search accounts..."
                emptyText="No other accounts available."
                wrapOptions
                disabled={isSaving || readOnly}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Transfer To</Label>
                {toAccountId && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Balance:</span>
                    {toBalance.loading ? (
                      <Skeleton className="h-4 w-16" />
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {toBalance.balance !== null && (
                          <>
                            {formatCurrency(Math.abs(toBalance.balance))}
                            <span className="ml-0.5 text-[10px] text-muted-foreground">
                              {toBalance.balance >= 0 ? "Dr" : "Cr"}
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
                      onClick={() => fetchBalance("to", undefined, true)}
                      disabled={toBalance.loading || readOnly}
                    >
                      <RefreshCcw className={cn("h-3 w-3", toBalance.loading && "animate-spin")} />
                    </Button>
                  </div>
                )}
              </div>
              <Command
                value={toAccountId}
                onValueChange={value => setValue("toAccountId", value)}
                options={toOptions}
                placeholder="Select destination account"
                searchPlaceholder="Search accounts..."
                emptyText="No other accounts available."
                wrapOptions
                disabled={isSaving || readOnly}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Amount</Label>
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
              placeholder="Reason for the transfer"
              className="min-h-24 resize-none"
              disabled={isSaving || readOnly}
            />
          </div>
          <div className="rounded-lg border border-muted/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            <p>
              {"This "}
              {isEditing ? "updates" : "creates"}
              {" a balanced journal entry on "}
              {format(date, "dd MMM yyyy")}
              {" by debiting the destination account and crediting the source account."}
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
