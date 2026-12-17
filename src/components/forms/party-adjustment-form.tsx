import { format } from "date-fns";
import { LoaderCircle, CalendarIcon } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command } from "@/components/ui/command";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { formatCurrency, cn } from "@/lib/utils";
const EMPTY_BALANCE = {
  balance: null,
  status: null,
  loading: false
};
function formatBalanceStatus(balance, status, partyType) {
  if (balance === null) {
    return "No balance loaded";
  } else if (Math.abs(balance) < 0.005) {
    return `${formatCurrency(0)} Settled`;
  } else if (partyType === "VENDOR") {
    return `${formatCurrency(Math.abs(balance))} ${balance >= 0 ? "Payable" : "Advance"}`;
  } else if (status === "ADVANCE_FROM_CUSTOMER" || balance < 0) {
    return `${formatCurrency(Math.abs(balance))} Advance`;
  } else {
    return `${formatCurrency(Math.abs(balance))} Receivable`;
  }
}
function roundAmount(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}
export function PartyAdjustmentForm({
  open,
  onOpenChange,
  mode,
  vendors,
  customers,
  initialData,
  readOnly = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  vendors?: any;
  customers?: any;
  initialData?: any;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const { mode: contextMode, setIsBusy } = useBusinessMode();
  const defaultMode = mode || contextMode;
  const isEditing = !!initialData?.id;
  const excludedReference = (isEditing && !readOnly && initialData?.id) || null;
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [date, setDate] = useState(new Date());
  const [adjustmentMode, setAdjustmentMode] = useState(defaultMode);
  const [sourceBalance, setSourceBalance] = useState(EMPTY_BALANCE);
  const [targetBalance, setTargetBalance] = useState(EMPTY_BALANCE);
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      sourcePartyType: "VENDOR",
      sourcePartyId: "",
      targetPartyType: "CUSTOMER",
      targetPartyId: "",
      amount: "",
      notes: ""
    }
  });
  const sourcePartyType = watch("sourcePartyType") || "VENDOR";
  const sourcePartyId = watch("sourcePartyId");
  const targetPartyType = watch("targetPartyType") || "CUSTOMER";
  const targetPartyId = watch("targetPartyId");
  const sourceOptions = useMemo(
    () =>
      sourcePartyType === "VENDOR"
        ? vendors.map(vendor => ({
            value: vendor.id,
            label: vendor.companyName ? `${vendor.personName} (${vendor.companyName})` : vendor.personName
          }))
        : customers.map(customer => ({
            value: customer.id,
            label: customer.name
          })),
    [customers, sourcePartyType, vendors]
  );
  const targetOptions = useMemo(
    () =>
      targetPartyType === "VENDOR"
        ? vendors.map(vendor => ({
            value: vendor.id,
            label: vendor.companyName ? `${vendor.personName} (${vendor.companyName})` : vendor.personName
          }))
        : customers.map(customer => ({
            value: customer.id,
            label: customer.name
          })),
    [customers, targetPartyType, vendors]
  );
  const maxAmount = useMemo(() => {
    const sourceAmount = sourceBalance.balance;
    if (sourceAmount === null || sourceAmount <= 0.005) {
      return null;
    }
    if (sourcePartyType === targetPartyType) {
      return roundAmount(sourceAmount);
    }
    const targetAmount = targetBalance.balance;
    if (targetAmount === null || targetAmount <= 0.005) {
      return null;
    } else {
      return roundAmount(Math.min(sourceAmount, targetAmount));
    }
  }, [sourceBalance.balance, sourcePartyType, targetBalance.balance, targetPartyType]);
  const canSubmit =
    !readOnly &&
    maxAmount !== null &&
    maxAmount > 0.005 &&
    !sourceBalance.loading &&
    (sourcePartyType === targetPartyType || !targetBalance.loading);
  useEffect(() => {
    (async () => {
      if (open) {
        if (initialData?.id) {
          setIsLoadingDetails(true);
          try {
            const journalMode = initialData.mode || defaultMode;
            setAdjustmentMode(journalMode);
            const params = new URLSearchParams({
              journalNumber: initialData.id,
              mode: journalMode
            });
            const response = await fetch(`/api/party-adjustments?${params.toString()}`);
            if (!response.ok) {
              throw Error(await getErrorMessageFromResponse(response, "Failed to fetch adjustment details"));
            }
            const data = await response.json();
            setAdjustmentMode(data.mode || journalMode);
            setDate(new Date(data.date));
            setValue("sourcePartyType", data.sourcePartyType);
            setValue("sourcePartyId", data.sourcePartyId);
            setValue("targetPartyType", data.targetPartyType);
            setValue("targetPartyId", data.targetPartyId);
            setValue("amount", Number(data.amount));
            setValue("notes", data.notes || "");
          } catch (error) {
            console.error("Fetch party adjustment error:", error);
            toast.error(getErrorMessage(error, "Could not load latest adjustment data. Showing cached values."));
            setAdjustmentMode(initialData.mode || defaultMode);
            setDate(initialData.date ? new Date(initialData.date) : new Date());
            setValue("sourcePartyType", initialData.sourcePartyType || "VENDOR");
            setValue("sourcePartyId", initialData.sourcePartyId || "");
            setValue("targetPartyType", initialData.targetPartyType || "CUSTOMER");
            setValue("targetPartyId", initialData.targetPartyId || "");
            setValue("amount", typeof initialData.amount == "number" ? initialData.amount : "");
            setValue("notes", initialData.notes || "");
          } finally {
            setIsLoadingDetails(false);
          }
          return;
        }
        setAdjustmentMode(defaultMode);
        reset({
          sourcePartyType: "VENDOR",
          sourcePartyId: "",
          targetPartyType: "CUSTOMER",
          targetPartyId: "",
          amount: "",
          notes: ""
        });
        setDate(new Date());
        setSourceBalance(EMPTY_BALANCE);
        setTargetBalance(EMPTY_BALANCE);
      }
    })();
  }, [defaultMode, initialData, open, reset, setValue]);
  useEffect(() => {
    if (open) {
      (async (partyType, partyId, setBalance) => {
        if (!partyId) {
          return setBalance(EMPTY_BALANCE);
        }
        setBalance(previous => ({
          ...previous,
          loading: true
        }));
        try {
          const params = new URLSearchParams({
            entityId: partyId,
            type: partyType,
            mode: adjustmentMode
          });
          if (excludedReference) {
            params.set("excludeReference", excludedReference);
          }
          const response = await fetch(`/api/ledger/balance?${params.toString()}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch balance"));
          }
          const data = await response.json();
          setBalance({
            balance: data.balance,
            status: data.status || null,
            loading: false
          });
        } catch (error) {
          console.error("Failed to fetch party balance", error);
          setBalance({
            balance: null,
            status: null,
            loading: false
          });
        }
      })(sourcePartyType, sourcePartyId, setSourceBalance);
    }
  }, [excludedReference, open, adjustmentMode, sourcePartyId, sourcePartyType]);
  useEffect(() => {
    if (open) {
      (async (partyType, partyId, setBalance) => {
        if (!partyId) {
          return setBalance(EMPTY_BALANCE);
        }
        setBalance(previous => ({
          ...previous,
          loading: true
        }));
        try {
          const params = new URLSearchParams({
            entityId: partyId,
            type: partyType,
            mode: adjustmentMode
          });
          if (excludedReference) {
            params.set("excludeReference", excludedReference);
          }
          const response = await fetch(`/api/ledger/balance?${params.toString()}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch balance"));
          }
          const data = await response.json();
          setBalance({
            balance: data.balance,
            status: data.status || null,
            loading: false
          });
        } catch (error) {
          console.error("Failed to fetch party balance", error);
          setBalance({
            balance: null,
            status: null,
            loading: false
          });
        }
      })(targetPartyType, targetPartyId, setTargetBalance);
    }
  }, [excludedReference, open, adjustmentMode, targetPartyId, targetPartyType]);
  const onSubmit = async values => {
    if (readOnly) {
      onOpenChange(false);
      return;
    }
    if (!values.sourcePartyId) {
      toast.error("Please select the source party");
      return;
    }
    if (!values.targetPartyId) {
      toast.error("Please select the target party");
      return;
    }
    if (values.sourcePartyType === values.targetPartyType && values.sourcePartyId === values.targetPartyId) {
      toast.error("Source and target party must be different");
      return;
    }
    const amount = Number.parseFloat(String(values.amount ?? "").trim());
    if (!Number.isFinite(amount)) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (amount < 0) {
      toast.error("Adjustment amount cannot be negative");
      return;
    }
    if (!isEditing && amount === 0) {
      toast.error("Adjustment amount must be greater than zero");
      return;
    }
    if (amount > 0) {
      if (sourceBalance.balance !== null && sourceBalance.balance <= 0.005) {
        toast.error("The selected source party has no balance available");
        return;
      }
      if (sourceBalance.balance !== null && amount > sourceBalance.balance + 0.01) {
        toast.error(`Adjustment exceeds the source balance. Available: ${formatCurrency(sourceBalance.balance)}`);
        return;
      }
      if (
        values.sourcePartyType !== values.targetPartyType &&
        targetBalance.balance !== null &&
        targetBalance.balance <= 0.005
      ) {
        toast.error("The selected target party has no balance available to settle");
        return;
      }
      if (
        values.sourcePartyType !== values.targetPartyType &&
        targetBalance.balance !== null &&
        amount > targetBalance.balance + 0.01
      ) {
        toast.error(`Adjustment exceeds the target balance. Available: ${formatCurrency(targetBalance.balance)}`);
        return;
      }
    }
    setIsSaving(true);
    setIsBusy(true);
    try {
      const dateValue = formatDateForInput(date);
      const response = await fetch("/api/party-adjustments", {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          id: initialData?.id,
          journalNumber: initialData?.id,
          date: dateValue,
          sourcePartyType: values.sourcePartyType,
          sourcePartyId: values.sourcePartyId,
          targetPartyType: values.targetPartyType,
          targetPartyId: values.targetPartyId,
          amount,
          notes: values.notes,
          mode: adjustmentMode
        })
      });
      if (!response.ok) {
        throw Error(
          await getErrorMessageFromResponse(response, `Failed to ${isEditing ? "update" : "create"} adjustment`)
        );
      }
      toast.success(`Party adjustment ${isEditing ? "updated" : "recorded"} successfully`);
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${isEditing ? "update" : "create"} adjustment`));
    } finally {
      setIsSaving(false);
      setIsBusy(false);
    }
  };
  const title = readOnly ? "View Party Adjustment" : isEditing ? "Edit Party Adjustment" : "Record Party Adjustment";
  const description = readOnly
    ? "Review a non-cash party adjustment"
    : "Transfer or settle balances between parties without affecting cash or bank";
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
              getBusinessModeBadgeClassName(adjustmentMode)
            )}
          >
            {adjustmentMode}
          </span>
        </div>
      }
      description={description}
      maxWidth="md"
    >
      {isLoadingDetails ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-3">
            <LoaderCircle className="h-8 w-8 animate-spin mx-auto text-emerald-600" />
            <p className="text-sm text-muted-foreground">Loading adjustment data...</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
          <div className="space-y-5 flex-1 overflow-y-auto pb-6">
            <div className="space-y-2">
              <Label>Adjustment Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={readOnly}
                    className={cn("w-full justify-start text-left font-normal h-11", !date && "text-muted-foreground")}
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3 rounded-xl border p-4 bg-muted/20">
                <div className="space-y-2">
                  <Label>Source Party Type</Label>
                  <Tabs
                    value={sourcePartyType}
                    onValueChange={value => setValue("sourcePartyType", value)}
                    className="w-full"
                  >
                    <TabsList className="grid w-full grid-cols-2 h-11">
                      <TabsTrigger value="VENDOR" disabled={readOnly} className="h-9">
                        Vendor
                      </TabsTrigger>
                      <TabsTrigger value="CUSTOMER" disabled={readOnly} className="h-9">
                        Customer
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                <div className="space-y-2">
                  <Label>Source Party *</Label>
                  <Command
                    value={sourcePartyId}
                    onValueChange={value => setValue("sourcePartyId", value)}
                    options={sourceOptions}
                    placeholder={`Select ${sourcePartyType === "VENDOR" ? "vendor" : "customer"}`}
                    searchPlaceholder="Search parties..."
                    disabled={readOnly}
                  />
                </div>
                <div className="rounded-lg border bg-background px-3 py-2">
                  <div className="text-xs font-medium text-muted-foreground">
                    {excludedReference ? "Available Balance Before This Adjustment" : "Current Balance"}
                  </div>
                  {sourceBalance.loading ? (
                    <Skeleton className="h-5 w-32 mt-2" />
                  ) : (
                    <div className="mt-1 text-sm font-semibold">
                      {formatBalanceStatus(sourceBalance.balance, sourceBalance.status, sourcePartyType)}
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {sourcePartyType === "VENDOR"
                      ? "This vendor's balance will be reduced from the source side."
                      : "This customer's receivable will be reduced from the source side."}
                  </p>
                </div>
              </div>
              <div className="space-y-3 rounded-xl border p-4 bg-muted/20">
                <div className="space-y-2">
                  <Label>Target Party Type</Label>
                  <Tabs
                    value={targetPartyType}
                    onValueChange={value => setValue("targetPartyType", value)}
                    className="w-full"
                  >
                    <TabsList className="grid w-full grid-cols-2 h-11">
                      <TabsTrigger value="VENDOR" disabled={readOnly} className="h-9">
                        Vendor
                      </TabsTrigger>
                      <TabsTrigger value="CUSTOMER" disabled={readOnly} className="h-9">
                        Customer
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                <div className="space-y-2">
                  <Label>Target Party *</Label>
                  <Command
                    value={targetPartyId}
                    onValueChange={value => setValue("targetPartyId", value)}
                    options={targetOptions}
                    placeholder={`Select ${targetPartyType === "VENDOR" ? "vendor" : "customer"}`}
                    searchPlaceholder="Search parties..."
                    disabled={readOnly}
                  />
                </div>
                <div className="rounded-lg border bg-background px-3 py-2">
                  <div className="text-xs font-medium text-muted-foreground">
                    {excludedReference ? "Available Balance Before This Adjustment" : "Current Balance"}
                  </div>
                  {targetBalance.loading ? (
                    <Skeleton className="h-5 w-32 mt-2" />
                  ) : (
                    <div className="mt-1 text-sm font-semibold">
                      {formatBalanceStatus(targetBalance.balance, targetBalance.status, targetPartyType)}
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {sourcePartyType === targetPartyType
                      ? targetPartyType === "VENDOR"
                        ? "This vendor's payable will increase by the transferred amount."
                        : "This customer's receivable will increase by the transferred amount."
                      : targetPartyType === "VENDOR"
                        ? "This vendor's payable will be settled without moving cash or bank."
                        : "This customer's receivable will be settled without moving cash or bank."}
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label>Adjustment Amount (PKR) *</Label>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-8 px-3 text-xs"
                    onClick={() => {
                      if (canSubmit && maxAmount !== null) {
                        setValue("amount", maxAmount, {
                          shouldDirty: true,
                          shouldTouch: true
                        });
                      }
                    }}
                    disabled={!canSubmit}
                    title={maxAmount !== null ? `Use ${formatCurrency(maxAmount)}` : "No available balance"}
                  >
                    Max
                  </Button>
                )}
              </div>
              <Input
                type="number"
                step="0.01"
                min={Number(!isEditing) * 0.01}
                placeholder="0.00"
                disabled={readOnly}
                {...register("amount")}
                className="h-11 font-mono text-lg"
              />
              <p className="text-xs text-muted-foreground">
                Use this to settle or transfer balances between parties without affecting cash in hand or bank accounts.
                {isEditing ? " You can set this to 0 while correcting an existing adjustment." : ""}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                {...register("notes")}
                disabled={readOnly}
                placeholder="Optional notes..."
                rows={3}
                className="resize-none"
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
              {readOnly ? "Close" : "Cancel"}
            </Button>
            {!readOnly && (
              <Button
                type="submit"
                className="flex-1 h-11 bg-linear-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white"
                disabled={isSaving}
              >
                {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Update Adjustment" : "Record Adjustment"}
              </Button>
            )}
          </div>
        </form>
      )}
    </Drawer>
  );
}
