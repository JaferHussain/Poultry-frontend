import { format } from "date-fns";
import { LoaderCircle, CalendarIcon, TrendingDown, Calculator, RefreshCcw } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AdvanceUseField, NO_ADVANCE, advanceAmount, type AdvanceUse } from "@/components/forms/advance-use-field";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { amountsChanged, roundProduct } from "@/lib/accounting/rounding";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { TheirAccountPicker, kindsFor } from "@/components/party-accounts";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";
import { toKilograms, cn, formatCurrency } from "@/lib/utils";
function roundWeight(weight) {
  return Math.round((weight + Number.EPSILON) * 1000) / 1000;
}
function toDateKey(value) {
  if (!value) {
    return null;
  }
  if (typeof value == "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return match[1];
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    } else {
      return formatDateForInput(date);
    }
  }
  if (Number.isNaN(value.getTime())) {
    return null;
  } else {
    return formatDateForInput(value);
  }
}
function isOnOrBefore(first, second) {
  const firstKey = toDateKey(first);
  const secondKey = toDateKey(second);
  return !!firstKey && !!secondKey && firstKey <= secondKey;
}
export function SaleForm({
  open,
  onOpenChange,
  mode,
  customers,
  vehicles,
  accounts,
  onCreateCustomer,
  onCreateVehicle,
  initialData,
  initialLoading = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  customers?: any;
  vehicles?: any;
  accounts?: any;
  onCreateCustomer?: (...args: any[]) => any;
  onCreateVehicle?: (...args: any[]) => any;
  initialData?: any;
  initialLoading?: boolean;
}) {
  let stockParams;
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [isCheckingStock, setIsCheckingStock] = useState(false);
  const [stockOnHand, setAvailableStock] = useState(null);
  const [stockError, setStockError] = useState(null);
  const [originalSale, setOriginalSale] = useState(null);
  const [saleDate, setSaleDate] = useState(initialData?.saleDate ? new Date(initialData.saleDate) : new Date());
  const [originalAmounts, setOriginalAmounts] = useState(null);
  const [advance, setAdvance] = useState<AdvanceUse>(NO_ADVANCE);
  const router = useRouter();
  const { mode: contextMode } = useBusinessMode();
  const activeMode = mode || initialData?.mode || contextMode;
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      customerId: "",
      vehicleId: "",
      kg: "",
      gram: "",
      ratePerKg: "",
      notes: "",
      receivedAmount: "",
      paymentMethod: "CASH",
      depositAccountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: ""
    }
  });
  const { setIsBusy } = useBusinessMode();
  const resetForm = () => {
    reset({
      customerId: "",
      vehicleId: "",
      kg: "",
      gram: "",
      ratePerKg: "",
      notes: "",
      receivedAmount: "",
      paymentMethod: "CASH",
      depositAccountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: ""
    });
    setSaleDate(new Date());
    setOriginalSale(null);
    setAdvance(NO_ADVANCE);
    setOriginalAmounts(null);
  };
  const [isLoadingData, setIsLoadingData] = useState(false);
  stockParams = new URLSearchParams({
    date: formatDateForInput(saleDate) || "",
    mode: activeMode
  });
  if (initialData?.id) {
    stockParams.set("excludeSaleId", initialData.id);
  }
  const stockQuery = stockParams.toString();
  useEffect(() => {
    (async () => {
      if (open) {
        if (initialData?.id) {
          if (initialData.saleDate) {
            setSaleDate(new Date(initialData.saleDate));
          }
          setIsLoadingData(true);
          try {
            const response = await fetch(`/api/b2c-sale/${initialData.id}?mode=${activeMode}`);
            if (!response.ok) {
              throw Error(await getErrorMessageFromResponse(response, "Failed to fetch sale"));
            }
            const data = await response.json();
            setSaleDate(new Date(data.saleDate));
            const weightKg = Number(data.weightKg);
            reset({
              customerId: data.customerId,
              vehicleId: data.vehicleId,
              kg: Math.floor(weightKg).toString(),
              gram: Math.round((weightKg % 1) * 1000).toString(),
              ratePerKg: data.ratePerKg,
              notes: data.notes,
              receivedAmount: data.payment ? data.payment.amount : "",
              paymentMethod: data.payment ? data.payment.paymentMethod : "CASH",
              depositAccountId: data.payment ? data.payment.accountId : "",
              chequeNumber: data.payment ? data.payment.chequeNumber : "",
              chequeBank: data.payment ? data.payment.chequeBank : "",
              chequeClearingDate:
                data.payment && data.payment.chequeClearDate
                  ? format(new Date(data.payment.chequeClearDate), "yyyy-MM-dd")
                  : "",
              onlineReference: data.payment ? data.payment.onlineReference : ""
            });
            setOriginalSale({
              saleDate: data.saleDate,
              weightKg: Number(data.weightKg || 0)
            });
            setOriginalAmounts({
              weightKg: Number(data.weightKg || 0),
              ratePerKg: Number(data.ratePerKg || 0),
              totalAmount: Number(data.totalAmount || 0)
            });
          } catch (error) {
            console.error("Fetch sale error:", error);
            toast.error(getErrorMessage(error, "Could not load latest data. Showing cached version."));
            setSaleDate(new Date(initialData.saleDate));
            reset({
              customerId: initialData.customerId,
              vehicleId: initialData.vehicleId,
              kg: Math.floor(initialData.weightKg).toString(),
              gram: Math.round((initialData.weightKg % 1) * 1000).toString(),
              ratePerKg: initialData.ratePerKg,
              notes: initialData.notes,
              receivedAmount: initialData.receivedAmount || "",
              paymentMethod: initialData.paymentMethod || "CASH",
              depositAccountId: initialData.depositAccountId || "",
              chequeNumber: initialData.chequeNumber || "",
              chequeBank: initialData.chequeBank || "",
              chequeClearingDate: initialData.chequeClearDate
                ? format(new Date(initialData.chequeClearDate), "yyyy-MM-dd")
                : "",
              onlineReference: initialData.onlineReference || ""
            });
            setOriginalSale({
              saleDate: initialData.saleDate,
              weightKg: Number(initialData.weightKg || 0)
            });
            setOriginalAmounts({
              weightKg: Number(initialData.weightKg || 0),
              ratePerKg: Number(initialData.ratePerKg || 0),
              totalAmount: Number(initialData.totalAmount || 0)
            });
          } finally {
            setIsLoadingData(false);
          }
        } else {
          resetForm();
          setOriginalSale(null);
        }
      }
    })();
  }, [open, initialData, activeMode, reset]);
  useEffect(() => {
    if (open) {
      (async () => {
        setIsCheckingStock(true);
        setStockError(null);
        try {
          const response = await fetch(`/api/stock/check?${stockQuery}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to check stock"));
          }
          const data = await response.json();
          setAvailableStock(Number(data.availableStock || 0));
        } catch (error) {
          console.error("Failed to fetch stock:", error);
          setAvailableStock(null);
          setStockError(getErrorMessage(error, "Failed to check stock"));
        } finally {
          setIsCheckingStock(false);
        }
      })();
    }
  }, [saleDate, open, stockQuery]);
  const customerId = watch("customerId");
  // New bill paid by Online / Bank: the customer's saved account (or one typed in).
  const [theirAccount, setTheirAccount] = useState("");
  const askTheirAccount = !initialData && !!customerId && Number(watch("receivedAmount")) > 0 && kindsFor(watch("paymentMethod")).length > 0;
  const vehicleId = watch("vehicleId");
  const kg = watch("kg");
  const gram = watch("gram");
  const ratePerKg = watch("ratePerKg");
  const paymentMethod = watch("paymentMethod") || "CASH";
  const depositAccountId = watch("depositAccountId");
  const chequeClearingDate = watch("chequeClearingDate");
  const totalWeight = kg ? toKilograms(parseFloat(kg || "0"), parseFloat(gram || "0")) : 0;
  const rate = ratePerKg ? parseFloat(ratePerKg) : 0;
  const totalAmount =
    totalWeight && ratePerKg
      ? originalAmounts && !amountsChanged(totalWeight, rate, originalAmounts.weightKg, originalAmounts.ratePerKg)
        ? originalAmounts.totalAmount
        : roundProduct(totalWeight, rate)
      : 0;
  const depositAccounts = useMemo(
    () =>
      filterSettlementAccounts(accounts, paymentMethod, {
        includeSelectedId: depositAccountId
      }),
    [accounts, paymentMethod, depositAccountId]
  );
  const sellableStock =
    stockOnHand === null
      ? null
      : (function ({ availableStock, existingWeightKg, existingSaleDate, nextSaleDate }) {
          const existingWeight = isOnOrBefore(existingSaleDate, nextSaleDate) ? Math.max(0, existingWeightKg) : 0;
          return roundWeight(Math.max(0, availableStock) - existingWeight);
        })({
          availableStock: stockOnHand,
          existingWeightKg: originalSale?.weightKg || 0,
          existingSaleDate: originalSale?.saleDate,
          nextSaleDate: saleDate
        });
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
    const isValidAccount = depositAccounts.some(account => account.id === depositAccountId);
    if (depositAccountId && !isValidAccount) {
      setValue("depositAccountId", "");
    } else if (!depositAccountId && depositAccounts.length === 1) {
      setValue("depositAccountId", depositAccounts[0].id);
    }
  }, [depositAccountId, depositAccounts, setValue]);
  const onSubmit = async values => {
    if (!values.customerId) {
      toast.error("Please select a customer");
      return;
    }
    const weightKg = toKilograms(parseFloat(values.kg), parseFloat(values.gram || "0"));
    if (weightKg <= 0) {
      toast.error("Weight must be greater than zero");
      return;
    }
    setIsLoading(true);
    setIsBusy(true);
    try {
      let saveResponse;
      const receivedAmount = values.receivedAmount ? parseFloat(values.receivedAmount) : 0;
      const hasPayment = receivedAmount > 0;
      const isCheque = values.paymentMethod === "CHEQUE";
      const isOnline = values.paymentMethod === "ONLINE";
      if (hasPayment && !values.depositAccountId) {
        toast.error(paymentMethod === "CASH" ? "Please select a cash account" : "Please select a bank account");
        return;
      }
      const response = await fetch(`/api/stock/check?${stockQuery}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to check stock"));
      }
      const data = await response.json();
      const stockAvailable = (function ({ availableStock }) {
        return roundWeight(Math.max(0, availableStock));
      })({
        availableStock: Number(data.availableStock || 0)
      });
      if (weightKg > stockAvailable) {
        toast.error(`Insufficient stock. Available: ${stockAvailable.toFixed(3)} KG`);
        setIsLoading(false);
        setIsBusy(false);
        return;
      }
      const parsedRate = parseFloat(values.ratePerKg);
      const computedTotal = roundProduct(weightKg, parsedRate);
      const advanceUsed = advanceAmount(advance);
      // More than the bill on a new sale: the extra is kept as the customer's advance.
      const extraReceived = receivedAmount - computedTotal;
      if (extraReceived > 0.005 && initialData) {
        toast.error("When editing, received amount cannot be more than the total. Record extra money in Payments as Advance.");
        return;
      }
      if (extraReceived > 0.005 && advanceUsed > 0) {
        toast.error("Either use the advance or take extra money on this sale, not both");
        return;
      }
      if (extraReceived <= 0.005 && receivedAmount + advanceUsed > computedTotal + 0.01) {
        toast.error("Received amount plus advance used cannot be more than the total");
        return;
      }
      const payload = {
        saleDate: formatDateForInput(saleDate),
        customerId: values.customerId,
        vehicleId: values.vehicleId || null,
        weightKg,
        ratePerKg: parsedRate,
        totalAmount: computedTotal,
        notes:
          askTheirAccount && theirAccount && !isOnline ? [values.notes, `Received from ${theirAccount}`].filter(Boolean).join(" · ") : values.notes,
        receivedAmount,
        // Editing always sends it, so taking the advance off is saved too.
        ...(initialData || advanceUsed > 0 ? { advanceUsed } : {}),
        paymentMethod: (hasPayment && values.paymentMethod) || "CASH",
        depositAccountId: (hasPayment && values.depositAccountId) || null,
        chequeNumber: (hasPayment && isCheque && values.chequeNumber) || null,
        chequeBank: (hasPayment && isCheque && values.chequeBank) || null,
        chequeClearDate:
          hasPayment && isCheque && values.chequeClearingDate
            ? formatDateForInput(new Date(values.chequeClearingDate))
            : null,
        mode: activeMode,
        onlineReference:
          (hasPayment && isOnline && [askTheirAccount ? theirAccount : "", values.onlineReference].filter(Boolean).join(" · ")) || null
      };
      if (
        !(saveResponse = initialData
          ? await fetch(`/api/b2c-sale/${initialData.id}`, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify(payload)
            })
          : await fetch("/api/b2c-sale", {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify(payload)
            })).ok
      ) {
        throw Error(
          await getErrorMessageFromResponse(
            saveResponse,
            initialData ? "Failed to update sale" : "Failed to create sale"
          )
        );
      }
      toast.success(initialData ? "Sale updated successfully" : "Sale created successfully");
      resetForm();
      onOpenChange(false);
      window.dispatchEvent(new Event("refresh-global-search"));
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, initialData ? "Failed to update sale" : "Failed to create sale"));
    } finally {
      setIsLoading(false);
      setIsBusy(false);
    }
  };
  const [customerBalance, setCustomerBalance] = useState(null);
  const [customerBalanceStatus, setCustomerBalanceStatus] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  useEffect(() => {
    setIsLoading(initialLoading);
  }, [initialLoading]);
  const fetchCustomerBalance = async (silent = false) => {
    if (!customerId) {
      setCustomerBalance(null);
      setCustomerBalanceStatus(null);
      return;
    }
    setIsLoadingBalance(true);
    try {
      const response = await fetch(`/api/ledger/balance?entityId=${customerId}&type=CUSTOMER&mode=${activeMode}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch balance"));
      }
      const data = await response.json();
      setCustomerBalance(data.balance);
      setCustomerBalanceStatus(data.status || null);
    } catch (error) {
      console.error("Failed to fetch balance", error);
      setCustomerBalance(null);
      setCustomerBalanceStatus(null);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh balance"));
      }
    } finally {
      setIsLoadingBalance(false);
    }
  };
  useEffect(() => {
    if (open && customerId) {
      fetchCustomerBalance();
    }
  }, [customerId, open]);
  // A new sale: another customer's advance does not carry over.
  useEffect(() => {
    if (!initialData) setAdvance(NO_ADVANCE);
  }, [customerId, initialData]);
  const title = (
    <div className="flex items-center gap-2">
      {initialData ? "Edit Sale Transaction" : "New Sale Transaction"}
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
      onOpenChange={onOpenChange}
      title={title}
      description={initialData ? "Update sale details" : "Record a new poultry sale from stock"}
    >
      {isLoadingData ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-3">
            <LoaderCircle className="h-8 w-8 animate-spin mx-auto text-emerald-600" />
            <p className="text-sm text-muted-foreground">Loading sale data...</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
          <div className="space-y-6 flex-1 overflow-y-auto pb-6">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Sale Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-11",
                      !saleDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {saleDate ? format(saleDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={saleDate}
                    onSelect={selected => selected && setSaleDate(selected)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-emerald-600" />
                Transaction Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Customer *</Label>
                  <Command
                    value={customerId}
                    onValueChange={value => setValue("customerId", value)}
                    options={customers.map(customer => ({
                      value: customer.id,
                      label: customer.name
                    }))}
                    placeholder="Select customer"
                    searchPlaceholder="Search customers..."
                    onCreateNew={onCreateCustomer}
                    createNewLabel="Add new customer"
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Vehicle (Optional)</Label>
                  <Command
                    value={vehicleId}
                    onValueChange={value => setValue("vehicleId", value)}
                    options={vehicles.map(vehicle => ({
                      value: vehicle.id,
                      label: vehicle.vehicleNumber
                    }))}
                    placeholder="Select vehicle"
                    searchPlaceholder="Search vehicles..."
                    onCreateNew={onCreateVehicle}
                    createNewLabel="Add new vehicle"
                    disabled={isLoading}
                  />
                </div>
              </div>
            </div>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-600" />
                {"Quantity & Pricing"}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Weight *</Label>
                  <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                      <Input type="number" step="0.001" placeholder="0" {...register("kg")} className="h-11" />
                      <p className="text-xs text-muted-foreground">Kilograms</p>
                    </div>
                    <div className="w-28 space-y-1">
                      <Input type="number" placeholder="0" {...register("gram")} className="h-11" />
                      <p className="text-xs text-muted-foreground">Grams</p>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    {isCheckingStock ? (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <LoaderCircle className="h-3 w-3 animate-spin" />
                        Checking stock...
                      </div>
                    ) : stockError ? (
                      <p className="text-xs text-destructive">{stockError}</p>
                    ) : sellableStock !== null ? (
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-medium text-muted-foreground">Available Stock:</p>
                        <span
                          className={cn(
                            "text-xs font-bold",
                            sellableStock <= 0 ? "text-red-500" : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {sellableStock.toFixed(3)}
                          {" KG"}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-red-500">Stock info unavailable</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Rate per KG (PKR) *</Label>
                  <Input type="number" step="0.01" placeholder="0.00" {...register("ratePerKg")} className="h-11" />
                </div>
              </div>
              {totalAmount > 0 && (
                <div className="p-4 rounded-xl bg-linear-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Amount</span>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(totalAmount)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {totalWeight.toFixed(3)}
                        {" KG ×"} {formatCurrency(parseFloat(ratePerKg || "0"))}/KG
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-600" />
                Receipt Details (Optional)
              </h3>
              <AdvanceUseField
                kind="sale"
                documentId={initialData?.id}
                originalPartyId={initialData?.customerId}
                partyId={customerId}
                partyBalance={customerBalance}
                total={totalAmount}
                paid={parseFloat(watch("receivedAmount") || "0") || 0}
                value={advance}
                onChange={setAdvance}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label className="text-sm">Received Amount</Label>
                    {customerId && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Receivable:</span>
                        {isLoadingBalance ? (
                          <Skeleton className="h-4 w-16" />
                        ) : customerBalance !== null ? (
                          <span
                            className={cn(
                              "text-xs font-bold",
                              customerBalanceStatus === "SETTLED"
                                ? "text-muted-foreground"
                                : customerBalanceStatus === "RECEIVABLE"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-blue-600 dark:text-blue-400"
                            )}
                          >
                            {formatCurrency(Math.abs(customerBalance))}
                            <span className="ml-0.5 text-[10px] text-muted-foreground">
                              {customerBalanceStatus === "SETTLED"
                                ? "Settled"
                                : customerBalanceStatus === "RECEIVABLE"
                                  ? "Receivable"
                                  : "Advance"}
                            </span>
                          </span>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 -mr-1"
                          onClick={() => fetchCustomerBalance(true)}
                          disabled={isLoadingBalance}
                        >
                          <RefreshCcw className={cn("h-3 w-3", isLoadingBalance && "animate-spin")} />
                        </Button>
                      </div>
                    )}
                  </div>
                  <Input type="number" placeholder="0.00" {...register("receivedAmount")} className="h-11" />
                  {totalAmount > 0 && (parseFloat(watch("receivedAmount") || "0") || 0) > totalAmount + 0.005 && (
                    <p
                      className={cn(
                        "text-xs rounded-md border px-2 py-1.5",
                        initialData
                          ? "border-destructive/40 text-destructive"
                          : "border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300"
                      )}
                    >
                      {initialData
                        ? "Cannot be more than the total when editing. Record extra money in Payments as Advance."
                        : `${formatCurrency((parseFloat(watch("receivedAmount") || "0") || 0) - totalAmount)} more than this bill will be kept as the customer's advance.`}
                    </p>
                  )}
                </div>
                {watch("receivedAmount") > 0 && (
                  <>
                    <div className="space-y-2">
                      <Label className="text-sm">Payment Method</Label>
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
                        placeholder="Select method"
                        searchPlaceholder="Search methods..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">{paymentMethod === "CASH" ? "Cash Account" : "Bank Account"}</Label>
                      <Command
                        value={depositAccountId}
                        onValueChange={value => setValue("depositAccountId", value)}
                        options={depositAccounts.map(account => ({
                          value: account.id,
                          label: formatAccountLabel(account)
                        }))}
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
                          <Label className="text-sm">Cheque Number</Label>
                          <Input type="text" placeholder="Cheque #" {...register("chequeNumber")} className="h-11" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">Bank Name</Label>
                          <Input type="text" placeholder="Bank name" {...register("chequeBank")} className="h-11" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">Clearing Date</Label>
                          <DatePicker
                            date={chequeClearingDate ? new Date(chequeClearingDate) : undefined}
                            onDateChange={date =>
                              setValue("chequeClearingDate", date ? format(date, "yyyy-MM-dd") : "")
                            }
                            placeholder="Pick a clearing date"
                          />
                        </div>
                      </div>
                    )}
                    {askTheirAccount && (
                      <TheirAccountPicker
                        partyType="CUSTOMER"
                        partyId={customerId}
                        method={paymentMethod}
                        onChange={setTheirAccount}
                        mode={activeMode}
                        required={false}
                        label="Received from customer's account (optional)"
                      />
                    )}
                    {paymentMethod === "ONLINE" && (
                      <div className="space-y-2">
                        <Label className="text-sm">Reference Number</Label>
                        <Input
                          type="text"
                          placeholder="Transaction reference"
                          {...register("onlineReference")}
                          className="h-11"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label className="text-sm">Internal Notes (Optional)</Label>
              <Textarea
                {...register("notes")}
                placeholder="Add any additional notes or remarks..."
                className="min-h-20 resize-none"
              />
            </div>
          </div>
          <div className="sticky bottom-0 flex gap-3 px-6 py-4 bg-background border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-11"
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-500/20"
              disabled={isLoading}
            >
              {isLoading && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {initialData ? "Update Sale" : "Create Sale"}
            </Button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
