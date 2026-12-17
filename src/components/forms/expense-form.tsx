import { format } from "date-fns";
import { LoaderCircle, CalendarIcon, Calculator } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { filterSettlementAccounts, formatAccountLabel } from "@/lib/payment-method";
import { TheirAccountPicker, kindsFor } from "@/components/party-accounts";
import { toConstantCase, toTitleCase } from "@/lib/string-case";
import { cn, formatCurrency } from "@/lib/utils";
function AddExpenseCategoryDialog({
  open,
  onOpenChange,
  onSuccess,
  existingCategories
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  onSuccess?: (...args: any[]) => any;
  existingCategories?: any;
}) {
  const [categoryName, setCategoryName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    if (!open) {
      setCategoryName("");
    }
  }, [open]);
  const handleSubmit = async event => {
    event.preventDefault();
    if (!categoryName.trim()) {
      return;
    }
    const value = toConstantCase(categoryName);
    if (existingCategories.find(category => category.value === value)) {
      toast.error("This expense type already exists");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/expense-categories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: categoryName.trim()
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to create category"));
      }
      onSuccess(categoryName.trim());
      setCategoryName("");
      onOpenChange(false);
      toast.success("Expense type created");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to create expense type"));
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Add New Expense Type"
      description="Create a new category for your expenses"
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-4">
        <div className="space-y-2 px-6">
          <Label>Type Name *</Label>
          <Input
            value={categoryName}
            onChange={event => setCategoryName(event.target.value)}
            placeholder="e.g. Marketing, Office Supplies"
            className="h-11"
            autoFocus
          />
        </div>
        <div className="flex gap-3 px-6 py-4 bg-muted/20 border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSaving || !categoryName.trim()}
            className="flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
          >
            {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Create Type
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
export function ExpenseForm({
  open,
  onOpenChange,
  mode,
  vehicles,
  employees,
  accounts,
  onCreateEmployee,
  onCreateVehicle,
  expense,
  initialLoading = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  vehicles?: any;
  employees?: any;
  accounts?: any;
  onCreateEmployee?: (...args: any[]) => any;
  onCreateVehicle?: (...args: any[]) => any;
  expense?: any;
  initialLoading?: boolean;
}) {
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [expenseDate, setExpenseDate] = useState(new Date());
  const [categories, setCategories] = useState([]);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const router = useRouter();
  const [isLoadingData, setIsLoadingData] = useState(false);
  const { mode: contextMode, setIsBusy } = useBusinessMode();
  const activeMode = mode || expense?.mode || contextMode;
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      expenseType: "FUEL",
      amount: "",
      vehicleId: "",
      employeeId: "",
      paymentMethod: "CASH",
      accountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: "",
      notes: ""
    }
  });
  const resetForm = () => {
    reset({
      expenseType: "FUEL",
      amount: "",
      vehicleId: "",
      employeeId: "",
      paymentMethod: "CASH",
      accountId: "",
      chequeNumber: "",
      chequeBank: "",
      chequeClearingDate: "",
      onlineReference: "",
      notes: ""
    });
    setExpenseDate(new Date());
  };
  const fetchCategories = async () => {
    try {
      const response = await fetch("/api/expense-categories");
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to load expense categories"));
      }
      const fetched = (await response.json()).map(category => ({
        value: category.name,
        label: toTitleCase(category.name)
      }));
      setCategories(fetched);
    } catch (error) {
      console.error("Failed to fetch categories", error);
      toast.error(getErrorMessage(error, "Failed to load expense categories"));
    }
  };
  useEffect(() => {
    setIsLoading(initialLoading);
  }, [initialLoading]);
  useEffect(() => {
    if (open) {
      fetchCategories();
    }
  }, [open]);
  const expenseType = watch("expenseType") || "FUEL";
  const paymentMethod = watch("paymentMethod") || "CASH";
  const amount = watch("amount");
  const vehicleId = watch("vehicleId");
  const employeeId = watch("employeeId");
  // New expense for an employee paid online / by bank: their saved account (or one typed in).
  const [theirAccount, setTheirAccount] = useState("");
  const askTheirAccount = !expense && !!employeeId && kindsFor(paymentMethod).length > 0;
  const accountId = watch("accountId");
  // Salary for an employee who has an open advance (Advance Khata): part of it can be taken back from this salary.
  const isSalary = String(expenseType || "").toUpperCase() === "SALARY";
  const [advanceOpen, setAdvanceOpen] = useState(0);
  const [deduction, setDeduction] = useState("");
  useEffect(() => {
    setAdvanceOpen(0);
    setDeduction("");
    if (!open || expense || !isSalary || !employeeId) return;
    let active = true;
    fetch(`/api/advance-khata/employee/${employeeId}?mode=${encodeURIComponent(activeMode)}`)
      .then(response => (response.ok ? response.json() : null))
      .then(data => active && data && setAdvanceOpen(Math.max(0, Number(data.balance) || 0)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, expense, isSalary, employeeId, activeMode]);
  const deductionValue = Math.max(0, Number.parseFloat(deduction) || 0);
  const paymentAccounts = useMemo(
    () =>
      filterSettlementAccounts(accounts, paymentMethod, {
        includeSelectedId: accountId
      }),
    [accounts, paymentMethod, accountId]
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
    const isValidAccount = paymentAccounts.some(account => account.id === accountId);
    if (accountId && !isValidAccount) {
      setValue("accountId", "");
    } else if (!accountId && paymentAccounts.length === 1) {
      setValue("accountId", paymentAccounts[0].id);
    }
  }, [accountId, paymentAccounts, setValue]);
  useEffect(() => {
    (async () => {
      if (open) {
        if (expense?.id) {
          setIsLoadingData(true);
          try {
            const response = await fetch(`/api/expenses/${expense.id}?mode=${activeMode}`);
            if (!response.ok) {
              throw Error(await getErrorMessageFromResponse(response, "Failed to fetch expense"));
            }
            const data = await response.json();
            const dateValue = data.expenseDate;
            const date = dateValue ? new Date(dateValue) : new Date();
            setExpenseDate(isNaN(date.getTime()) ? new Date() : date);
            setValue("expenseType", data.type);
            setValue("amount", Number(data.amount));
            setValue("vehicleId", data.vehicles?.[0]?.vehicleId || "");
            setValue("employeeId", data.employeeId || "");
            if (data.payment) {
              setValue("paymentMethod", data.payment.paymentMethod);
              setValue("accountId", data.payment.accountId || "");
              setValue("chequeNumber", data.payment.chequeNumber || "");
              setValue("chequeBank", data.payment.chequeBank || "");
              const clearDate = data.payment.chequeClearDate ? new Date(data.payment.chequeClearDate) : null;
              setValue(
                "chequeClearingDate",
                clearDate && !isNaN(clearDate.getTime()) ? format(clearDate, "yyyy-MM-dd") : ""
              );
              setValue("onlineReference", data.payment.onlineReference || "");
            } else {
              setValue("paymentMethod", data.paymentMethod);
              setValue("accountId", data.accountId || "");
              setValue("chequeNumber", data.chequeNumber || "");
              setValue("chequeBank", data.chequeBank || "");
              const clearDate = data.chequeClearDate ? new Date(data.chequeClearDate) : null;
              setValue(
                "chequeClearingDate",
                clearDate && !isNaN(clearDate.getTime()) ? format(clearDate, "yyyy-MM-dd") : ""
              );
              setValue("onlineReference", data.onlineRef || "");
            }
            setValue("notes", data.notes || "");
          } catch (error) {
            console.error("Fetch expense error:", error);
            toast.error(getErrorMessage(error, "Could not load latest data. Showing cached version."));
            const dateValue = expense.expenseDate;
            const date = dateValue ? new Date(dateValue) : new Date();
            setExpenseDate(isNaN(date.getTime()) ? new Date() : date);
            setValue("expenseType", expense.type);
            setValue("amount", expense.amount);
            setValue("vehicleId", expense.vehicles?.[0]?.vehicleId || "");
            setValue("employeeId", expense.employeeId || "");
            setValue("paymentMethod", expense.paymentMethod);
            setValue("accountId", expense.accountId || "");
            setValue("chequeNumber", expense.chequeNumber || "");
            setValue("chequeBank", expense.chequeBank || "");
            const clearDate = expense.chequeClearDate ? new Date(expense.chequeClearDate) : null;
            setValue(
              "chequeClearingDate",
              clearDate && !isNaN(clearDate.getTime()) ? format(clearDate, "yyyy-MM-dd") : ""
            );
            setValue("onlineReference", expense.onlineRef || "");
            setValue("notes", expense.notes || "");
          } finally {
            setIsLoadingData(false);
          }
        } else {
          resetForm();
        }
      }
    })();
  }, [open, expense, activeMode, setValue, reset]);
  const onSubmit = async values => {
    const parsedAmount = Number.parseFloat(String(values.amount ?? "").trim());
    if (!Number.isFinite(parsedAmount)) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (parsedAmount < 0) {
      toast.error("Amount cannot be negative");
      return;
    }
    if (!expense && parsedAmount === 0) {
      toast.error("Expense amount must be greater than zero");
      return;
    }
    setIsLoading(true);
    setIsBusy(true);
    try {
      const url = expense ? `/api/expenses/${expense.id}` : "/api/expenses";
      const method = expense ? "PUT" : "POST";
      const dateValue = formatDateForInput(expenseDate);
      let expenseDateValue = dateValue || undefined;
      if (expense) {
        const originalDate = formatDateForInput(new Date(expense.expenseDate));
        if (dateValue === originalDate) {
          expenseDateValue = undefined;
        }
      }
      const isCheque = values.paymentMethod === "CHEQUE";
      const isOnline = values.paymentMethod === "ONLINE";
      if (deductionValue > 0 && (deductionValue > advanceOpen + 0.005 || deductionValue > parsedAmount + 0.005)) {
        toast.error(`Deduction can be at most ${formatCurrency(Math.min(advanceOpen, parsedAmount))}`);
        return;
      }
      if (!values.accountId) {
        toast.error(paymentMethod === "CASH" ? "Please select a cash account" : "Please select a bank account");
        return;
      }
      if (askTheirAccount && !theirAccount) {
        toast.error("Choose or enter the employee's JazzCash / EasyPaisa / bank account");
        return;
      }
      const paidTo = askTheirAccount ? theirAccount : "";
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          expenseDate: expenseDateValue,
          type: values.expenseType,
          amount: parsedAmount,
          vehicleId: values.vehicleId || null,
          employeeId: values.employeeId || null,
          paymentMethod: values.paymentMethod,
          accountId: values.accountId || null,
          chequeNumber: (isCheque && values.chequeNumber) || null,
          chequeBank: (isCheque && values.chequeBank) || null,
          chequeClearDate:
            isCheque && values.chequeClearingDate ? formatDateForInput(new Date(values.chequeClearingDate)) : null,
          mode: activeMode,
          onlineRef: (isOnline && [paidTo, values.onlineReference].filter(Boolean).join(" · ")) || null,
          notes: paidTo && !isOnline ? [values.notes, `Paid to ${paidTo}`].filter(Boolean).join(" · ") : values.notes,
          ...(!expense && isSalary && deductionValue > 0 ? { advanceDeduction: deductionValue } : {})
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, `Failed to ${expense ? "update" : "create"} expense`));
      }
      toast.success(`Expense ${expense ? "updated" : "created"} successfully`);
      resetForm();
      onOpenChange(false);
      window.dispatchEvent(new Event("refresh-global-search"));
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${expense ? "update" : "create"} expense`));
    } finally {
      setIsLoading(false);
      setIsBusy(false);
    }
  };
  const title = (
    <div className="flex items-center gap-2">
      {expense ? "Edit Expense" : "New Expense"}
      <span
        className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(activeMode))}
      >
        {activeMode}
      </span>
    </div>
  );
  return (
    <>
      <AddExpenseCategoryDialog
        open={isCategoryDialogOpen}
        onOpenChange={setIsCategoryDialogOpen}
        onSuccess={name => {
          const value = toConstantCase(name);
          const label = toTitleCase(value);
          setCategories(previous =>
            previous.some(category => category.value === value)
              ? previous
              : [
                  ...previous,
                  {
                    value,
                    label
                  }
                ]
          );
          setValue("expenseType", value);
          fetchCategories();
        }}
        existingCategories={categories}
      />
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        description={expense ? "Update expense details" : "Record a new business expense"}
      >
        {isLoadingData ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-3">
              <LoaderCircle className="h-8 w-8 animate-spin mx-auto text-emerald-600" />
              <p className="text-sm text-muted-foreground">Loading expense data...</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
            <div className="space-y-6 flex-1 overflow-y-auto pb-6">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Expense Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal h-11",
                        !expenseDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {expenseDate && !isNaN(expenseDate.getTime()) ? (
                        format(expenseDate, "PPP")
                      ) : (
                        <span>Pick a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={expenseDate}
                      onSelect={selected => selected && setExpenseDate(selected)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <Separator />
              <div className="space-y-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-600" />
                  Expense Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Expense Type *</Label>
                    <Command
                      value={expenseType}
                      onValueChange={value => setValue("expenseType", value)}
                      options={categories}
                      placeholder="Select expense type"
                      searchPlaceholder="Search types..."
                      onCreateNew={() => {
                        setIsCategoryDialogOpen(true);
                      }}
                      createNewLabel="Add new type"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Amount (PKR) *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={Number(!expense) * 0.01}
                      placeholder="0.00"
                      {...register("amount")}
                      className="h-11"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <div className="space-y-2">
                    <Label className="text-sm">Employee (Optional)</Label>
                    <Command
                      value={employeeId}
                      onValueChange={value => setValue("employeeId", value)}
                      options={employees.map(employee => ({
                        value: employee.id,
                        label: employee.name
                      }))}
                      placeholder="Select employee"
                      searchPlaceholder="Search employees..."
                      onCreateNew={onCreateEmployee}
                      createNewLabel="Add new employee"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                {!expense && isSalary && advanceOpen > 0.005 && (
                  <div className="space-y-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-amber-900 dark:text-amber-200">
                        Open advance: {formatCurrency(advanceOpen)}
                      </span>
                      <button
                        type="button"
                        className="text-xs text-emerald-700 hover:underline"
                        onClick={() =>
                          setDeduction(String(Math.min(advanceOpen, Number.parseFloat(String(amount || "0")) || advanceOpen)))
                        }
                      >
                        Deduct all
                      </button>
                    </div>
                    <Label className="text-sm">Deduct from advance (PKR)</Label>
                    <Input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={deduction}
                      onChange={e => setDeduction(e.target.value)}
                      placeholder="0"
                    />
                    <p className="text-xs text-amber-900 dark:text-amber-200">
                      Enter the full salary above.{" "}
                      {deductionValue > 0 && Number(amount) > 0
                        ? `Cash to hand over: ${formatCurrency(Math.max(0, Number(amount) - deductionValue))}. Advance left: ${formatCurrency(Math.max(0, advanceOpen - deductionValue))}.`
                        : "The deduction is taken back into the same cash/bank account."}
                    </p>
                  </div>
                )}
                {amount > 0 && (
                  <div className="p-4 rounded-xl bg-linear-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">Total Expense</span>
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(parseFloat(amount || "0"))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <Separator />
              <div className="space-y-4">
                <h3 className="text-sm font-semibold">Payment Method</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Method *</Label>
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
                  <div className="space-y-2">
                    <Label className="text-sm">{paymentMethod === "CASH" ? "Cash Account *" : "Bank Account *"}</Label>
                    <Command
                      value={accountId}
                      onValueChange={value => setValue("accountId", value)}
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
                </div>
                {paymentMethod === "CHEQUE" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm">Cheque Number</Label>
                      <Input {...register("chequeNumber")} placeholder="Cheque #" className="h-11" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Bank Name</Label>
                      <Input {...register("chequeBank")} placeholder="Bank name" className="h-11" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Clearing Date</Label>
                      <DatePicker
                        date={watch("chequeClearingDate") ? new Date(watch("chequeClearingDate")) : undefined}
                        onDateChange={date => setValue("chequeClearingDate", date ? format(date, "yyyy-MM-dd") : "")}
                        placeholder="Pick a clearing date"
                      />
                    </div>
                  </div>
                )}
                {askTheirAccount && (
                  <TheirAccountPicker partyType="EMPLOYEE" partyId={employeeId} method={paymentMethod} onChange={setTheirAccount} mode={activeMode} required />
                )}
                {paymentMethod === "ONLINE" && (
                  <div className="space-y-2">
                    <Label className="text-sm">Reference Number</Label>
                    <Input {...register("onlineReference")} placeholder="Transaction reference" className="h-11" />
                  </div>
                )}
              </div>
              <Separator />
              <div className="space-y-2">
                <Label className="text-sm">Notes (Optional)</Label>
                <Textarea
                  {...register("notes")}
                  placeholder="Add any additional notes..."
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
                {expense ? "Update" : "Create"}
                {" Expense"}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </>
  );
}
