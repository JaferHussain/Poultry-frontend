import { format } from "date-fns";
import { LoaderCircle, CalendarIcon, TrendingUp, Calculator, RefreshCcw } from "lucide-react";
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
export function PurchaseForm({
  open,
  onOpenChange,
  mode,
  vendors,
  vehicles,
  accounts,
  onCreateVendor,
  onCreateVehicle,
  initialData,
  initialLoading = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  vendors?: any;
  vehicles?: any;
  accounts?: any;
  onCreateVendor?: (...args: any[]) => any;
  onCreateVehicle?: (...args: any[]) => any;
  initialData?: any;
  initialLoading?: boolean;
}) {
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [purchaseDate, setPurchaseDate] = useState(
    initialData?.purchaseDate ? new Date(initialData.purchaseDate) : new Date()
  );
  const router = useRouter();
  const { mode: contextMode } = useBusinessMode();
  const activeMode = mode || initialData?.mode || contextMode;
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [originalPurchase, setOriginalPurchase] = useState(null);
  const [advance, setAdvance] = useState<AdvanceUse>(NO_ADVANCE);
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      vendorId: "",
      vehicleId: "",
      kg: "",
      gram: "",
      ratePerKg: "",
      notes: "",
      paidAmount: "",
      paymentMethod: "CASH",
      paymentAccountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: ""
    }
  });
  const { setIsBusy } = useBusinessMode();
  const resetForm = () => {
    reset({
      vendorId: "",
      vehicleId: "",
      kg: "",
      gram: "",
      ratePerKg: "",
      notes: "",
      paidAmount: "",
      paymentMethod: "CASH",
      paymentAccountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: ""
    });
    setPurchaseDate(new Date());
    setOriginalPurchase(null);
    setAdvance(NO_ADVANCE);
  };
  useEffect(() => {
    setIsLoading(initialLoading);
  }, [initialLoading]);
  useEffect(() => {
    (async () => {
      if (open) {
        if (initialData?.id) {
          if (initialData.purchaseDate) {
            setPurchaseDate(new Date(initialData.purchaseDate));
          }
          setIsLoadingData(true);
          try {
            const response = await fetch(`/api/b2c-purchase/${initialData.id}?mode=${activeMode}`);
            if (!response.ok) {
              throw Error(await getErrorMessageFromResponse(response, "Failed to fetch purchase"));
            }
            const data = await response.json();
            setPurchaseDate(new Date(data.purchaseDate));
            const weightKg = Number(data.weightKg);
            reset({
              vendorId: data.vendorId,
              vehicleId: data.vehicleId,
              kg: Math.floor(weightKg).toString(),
              gram: Math.round((weightKg % 1) * 1000).toString(),
              ratePerKg: data.ratePerKg,
              notes: data.notes,
              paidAmount: data.payment ? data.payment.amount : "",
              paymentMethod: data.payment ? data.payment.paymentMethod : "CASH",
              paymentAccountId: data.payment ? data.payment.accountId : "",
              chequeNumber: data.payment ? data.payment.chequeNumber : "",
              chequeBank: data.payment ? data.payment.chequeBank : "",
              chequeClearingDate:
                data.payment && data.payment.chequeClearDate
                  ? format(new Date(data.payment.chequeClearDate), "yyyy-MM-dd")
                  : "",
              onlineReference: data.payment ? data.payment.onlineReference : ""
            });
            setOriginalPurchase({
              weightKg: Number(data.weightKg || 0),
              ratePerKg: Number(data.ratePerKg || 0),
              totalCost: Number(data.totalCost || 0)
            });
          } catch (error) {
            console.error("Fetch purchase error:", error);
            toast.error(getErrorMessage(error, "Could not load latest data. Showing cached version."));
            setPurchaseDate(new Date(initialData.purchaseDate));
            reset({
              vendorId: initialData.vendorId,
              vehicleId: initialData.vehicleId,
              kg: Math.floor(initialData.weightKg).toString(),
              gram: Math.round((initialData.weightKg % 1) * 1000).toString(),
              ratePerKg: initialData.ratePerKg,
              notes: initialData.notes,
              paidAmount: initialData.paidAmount || "",
              paymentMethod: initialData.paymentMethod || "CASH",
              paymentAccountId: initialData.paymentAccountId || "",
              chequeNumber: initialData.chequeNumber || "",
              chequeBank: initialData.chequeBank || "",
              chequeClearingDate: initialData.chequeClearDate
                ? format(new Date(initialData.chequeClearDate), "yyyy-MM-dd")
                : "",
              onlineReference: initialData.onlineReference || ""
            });
            setOriginalPurchase({
              weightKg: Number(initialData.weightKg || 0),
              ratePerKg: Number(initialData.ratePerKg || 0),
              totalCost: Number(initialData.totalCost || 0)
            });
          } finally {
            setIsLoadingData(false);
          }
        } else {
          resetForm();
        }
      }
    })();
  }, [open, initialData, activeMode, reset]);
  const vendorId = watch("vendorId");
  // New bill paid by Online / Bank: the vendor's saved account (or one typed in).
  const [theirAccount, setTheirAccount] = useState("");
  const askTheirAccount = !initialData && !!vendorId && Number(watch("paidAmount")) > 0 && kindsFor(watch("paymentMethod")).length > 0;
  const vehicleId = watch("vehicleId");
  const kg = watch("kg");
  const gram = watch("gram");
  const ratePerKg = watch("ratePerKg");
  const paymentMethod = watch("paymentMethod") || "CASH";
  const paymentAccountId = watch("paymentAccountId");
  const chequeClearingDate = watch("chequeClearingDate");
  const totalWeight = kg ? toKilograms(parseFloat(kg || "0"), parseFloat(gram || "0")) : 0;
  const rate = ratePerKg ? parseFloat(ratePerKg) : 0;
  const totalCost =
    totalWeight && ratePerKg
      ? originalPurchase && !amountsChanged(totalWeight, rate, originalPurchase.weightKg, originalPurchase.ratePerKg)
        ? originalPurchase.totalCost
        : roundProduct(totalWeight, rate)
      : 0;
  const paymentAccounts = useMemo(
    () =>
      filterSettlementAccounts(accounts, paymentMethod, {
        includeSelectedId: paymentAccountId
      }),
    [accounts, paymentMethod, paymentAccountId]
  );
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
    const isValidAccount = paymentAccounts.some(account => account.id === paymentAccountId);
    if (paymentAccountId && !isValidAccount) {
      setValue("paymentAccountId", "");
    } else if (!paymentAccountId && paymentAccounts.length === 1) {
      setValue("paymentAccountId", paymentAccounts[0].id);
    }
  }, [paymentAccountId, paymentAccounts, setValue]);
  const onSubmit = async values => {
    if (!values.vendorId) {
      toast.error("Please select a vendor");
      return;
    }
    setIsLoading(true);
    setIsBusy(true);
    try {
      let response;
      const weightKg = toKilograms(parseFloat(values.kg), parseFloat(values.gram || "0"));
      const parsedRate = parseFloat(values.ratePerKg);
      const paidAmount = values.paidAmount ? parseFloat(values.paidAmount) : 0;
      const hasPayment = paidAmount > 0;
      const isCheque = values.paymentMethod === "CHEQUE";
      const isOnline = values.paymentMethod === "ONLINE";
      const computedTotal = roundProduct(weightKg, parsedRate);
      const dateValue = formatDateForInput(purchaseDate);
      const advanceUsed = advanceAmount(advance);
      // More than the bill on a new purchase: the extra is kept as an advance with the vendor.
      const extraPaid = paidAmount - computedTotal;
      if (extraPaid > 0.005 && initialData) {
        toast.error("When editing, paid amount cannot be more than the total. Record extra money in Payments as Advance.");
        return;
      }
      if (extraPaid > 0.005 && advanceUsed > 0) {
        toast.error("Either use the advance or pay extra on this purchase, not both");
        return;
      }
      if (extraPaid <= 0.005 && paidAmount + advanceUsed > computedTotal + 0.01) {
        toast.error("Paid amount plus advance used cannot be more than the total");
        return;
      }
      if (hasPayment && !values.paymentAccountId) {
        toast.error(paymentMethod === "CASH" ? "Please select a cash account" : "Please select a bank account");
        return;
      }
      if (askTheirAccount && !theirAccount) {
        toast.error("Choose or enter the vendor's JazzCash / EasyPaisa / bank account");
        return;
      }
      const payload = {
        purchaseDate: dateValue,
        vendorId: values.vendorId,
        vehicleId: values.vehicleId || null,
        weightKg,
        ratePerKg: parsedRate,
        totalCost: computedTotal,
        notes:
          askTheirAccount && theirAccount && !isOnline ? [values.notes, `Paid to ${theirAccount}`].filter(Boolean).join(" · ") : values.notes,
        paidAmount,
        // Editing always sends it, so taking the advance off is saved too.
        ...(initialData || advanceUsed > 0 ? { advanceUsed } : {}),
        paymentMethod: (hasPayment && values.paymentMethod) || "CASH",
        paymentAccountId: (hasPayment && values.paymentAccountId) || null,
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
        !(response = initialData
          ? await fetch(`/api/b2c-purchase/${initialData.id}`, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify(payload)
            })
          : await fetch("/api/b2c-purchase", {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify(payload)
            })).ok
      ) {
        throw Error(
          await getErrorMessageFromResponse(
            response,
            initialData ? "Failed to update purchase" : "Failed to create purchase"
          )
        );
      }
      toast.success(initialData ? "Purchase updated successfully" : "Purchase created successfully");
      resetForm();
      onOpenChange(false);
      window.dispatchEvent(new Event("refresh-global-search"));
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, initialData ? "Failed to update purchase" : "Failed to create purchase"));
    } finally {
      setIsLoading(false);
      setIsBusy(false);
    }
  };
  const title = (
    <div className="flex items-center gap-2">
      {initialData ? "Edit Purchase Transaction" : "New Purchase Transaction"}
      <span
        className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(activeMode))}
      >
        {activeMode}
      </span>
    </div>
  );
  const [vendorBalance, setVendorBalance] = useState(null);
  const [vendorBalanceStatus, setVendorBalanceStatus] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const fetchVendorBalance = async (silent = false) => {
    if (!vendorId) {
      setVendorBalance(null);
      setVendorBalanceStatus(null);
      return;
    }
    setIsLoadingBalance(true);
    try {
      const response = await fetch(`/api/ledger/balance?entityId=${vendorId}&type=VENDOR&mode=${activeMode}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to fetch balance"));
      }
      const data = await response.json();
      setVendorBalance(data.balance);
      setVendorBalanceStatus(data.status || null);
    } catch (error) {
      console.error("Failed to fetch balance", error);
      setVendorBalance(null);
      setVendorBalanceStatus(null);
      if (silent) {
        toast.error(getErrorMessage(error, "Failed to refresh balance"));
      }
    } finally {
      setIsLoadingBalance(false);
    }
  };
  useEffect(() => {
    if (open && vendorId) {
      fetchVendorBalance();
    }
  }, [vendorId, open]);
  // A new purchase: another vendor's advance does not carry over.
  useEffect(() => {
    if (!initialData) setAdvance(NO_ADVANCE);
  }, [vendorId, initialData]);
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={initialData ? "Update purchase details" : "Record a new poultry purchase and update stock"}
    >
      {isLoadingData ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-3">
            <LoaderCircle className="h-8 w-8 animate-spin mx-auto text-emerald-600" />
            <p className="text-sm text-muted-foreground">Loading purchase data...</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
          <div className="space-y-6 flex-1 overflow-y-auto pb-6">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Purchase Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-11",
                      !purchaseDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {purchaseDate ? format(purchaseDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={purchaseDate}
                    onSelect={selected => selected && setPurchaseDate(selected)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Transaction Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Vendor *</Label>
                  <Command
                    value={vendorId}
                    onValueChange={value => setValue("vendorId", value)}
                    options={vendors.map(vendor => ({
                      value: vendor.id,
                      label: `${vendor.personName}${vendor.companyName ? ` (${vendor.companyName})` : ""}`
                    }))}
                    placeholder="Select vendor"
                    searchPlaceholder="Search vendors..."
                    onCreateNew={onCreateVendor}
                    createNewLabel="Add new vendor"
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
                  {totalWeight > 0 && (
                    <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      {"Total: "}
                      {totalWeight.toFixed(3)}
                      {" KG"}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Rate per KG (PKR) *</Label>
                  <Input type="number" step="0.01" placeholder="0.00" {...register("ratePerKg")} className="h-11" />
                </div>
              </div>
              {totalCost > 0 && (
                <div className="p-4 rounded-xl bg-linear-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Cost</span>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(totalCost)}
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
                Payment Details (Optional)
              </h3>
              <AdvanceUseField
                kind="purchase"
                documentId={initialData?.id}
                originalPartyId={initialData?.vendorId}
                partyId={vendorId}
                partyBalance={vendorBalance}
                total={totalCost}
                paid={parseFloat(watch("paidAmount") || "0") || 0}
                value={advance}
                onChange={setAdvance}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label className="text-sm">Paid Amount</Label>
                    {vendorId && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Payable:</span>
                        {isLoadingBalance ? (
                          <Skeleton className="h-4 w-16" />
                        ) : vendorBalance !== null ? (
                          <span
                            className={cn(
                              "text-xs font-bold",
                              vendorBalanceStatus === "SETTLED"
                                ? "text-muted-foreground"
                                : vendorBalanceStatus === "PAYABLE"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-blue-600 dark:text-blue-400"
                            )}
                          >
                            {formatCurrency(Math.abs(vendorBalance))}
                            <span className="ml-0.5 text-[10px] text-muted-foreground">
                              {vendorBalanceStatus === "SETTLED"
                                ? "Settled"
                                : vendorBalanceStatus === "PAYABLE"
                                  ? "Payable"
                                  : "Advance"}
                            </span>
                          </span>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 -mr-1"
                          onClick={() => fetchVendorBalance(true)}
                          disabled={isLoadingBalance}
                        >
                          <RefreshCcw className={cn("h-3 w-3", isLoadingBalance && "animate-spin")} />
                        </Button>
                      </div>
                    )}
                  </div>
                  <Input type="number" placeholder="0.00" {...register("paidAmount")} className="h-11" />
                  {totalCost > 0 && (parseFloat(watch("paidAmount") || "0") || 0) > totalCost + 0.005 && (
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
                        : `${formatCurrency((parseFloat(watch("paidAmount") || "0") || 0) - totalCost)} more than this bill will be kept as an advance with the vendor (admin only).`}
                    </p>
                  )}
                </div>
                {watch("paidAmount") > 0 && (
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
                        value={paymentAccountId}
                        onValueChange={value => setValue("paymentAccountId", value)}
                        options={paymentAccounts.map(account => ({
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
                        partyType="VENDOR"
                        partyId={vendorId}
                        method={paymentMethod}
                        onChange={setTheirAccount}
                        mode={activeMode}
                        required={true}
                        label="Pay to vendor's account"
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
              {initialData ? "Update Purchase" : "Create Purchase"}
            </Button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
