import { format } from "date-fns";
import { CalendarIcon, LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";
export function AccountOpeningBalanceForm({
  open,
  onOpenChange,
  mode,
  accounts,
  initialData = null,
  readOnly = false
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  accounts?: any[];
  initialData?: any;
  readOnly?: boolean;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [date, setDate] = useState(new Date());
  const router = useRouter();
  const { mode: contextMode } = useBusinessMode();
  const activeMode = mode || contextMode;
  const isEditing = !!initialData?.id;
  const { register, handleSubmit, setValue, watch, reset } = useForm<any>({
    defaultValues: {
      accountId: "",
      amount: "",
      notes: ""
    }
  });
  const accountId = watch("accountId");
  const resetForm = () => {
    reset({
      accountId: "",
      amount: "",
      notes: ""
    });
    setDate(new Date());
  };
  useEffect(() => {
    if (open) {
      (async () => {
        if (!initialData?.id) {
          return resetForm();
        }
        setIsLoadingDetails(true);
        try {
          const response = await fetch(`/api/accounts/opening-balance/${initialData.id}?mode=${activeMode}`);
          if (!response.ok) {
            throw Error(await getErrorMessageFromResponse(response, "Failed to fetch opening balance details"));
          }
          const data = await response.json();
          setValue("accountId", data.accountId || "");
          setValue("amount", String(data.amount ?? ""));
          setValue("notes", data.notes || "");
          setDate(data.date ? new Date(data.date) : new Date());
        } catch (error) {
          toast.error(getErrorMessage(error, "Could not load opening balance details"));
        } finally {
          setIsLoadingDetails(false);
        }
      })();
    }
  }, [open, initialData, activeMode, reset, setValue]);
  const onSubmit = async values => {
    if (readOnly) {
      return;
    }
    if (!values.accountId) {
      toast.error("Please select an account");
      return;
    }
    const amount = Number(values.amount);
    if (!Number.isFinite(amount)) {
      toast.error("Please enter a valid opening balance amount");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(
        isEditing && initialData?.id
          ? `/api/accounts/opening-balance/${initialData.id}`
          : "/api/accounts/opening-balance",
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            accountId: values.accountId,
            amount,
            date: formatDateForInput(date),
            notes: values.notes,
            mode: activeMode
          })
        }
      );
      if (!response.ok) {
        throw Error(
          await getErrorMessageFromResponse(
            response,
            isEditing ? "Failed to update opening balance" : "Failed to record opening balance"
          )
        );
      }
      toast.success(isEditing ? "Opening balance updated successfully" : "Opening balance recorded successfully");
      window.dispatchEvent(new Event("refresh-global-search"));
      onOpenChange(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save opening balance"));
    } finally {
      setIsSaving(false);
    }
  };
  const accountOptions = (accounts || []).map(account => ({
    value: account.id,
    label: `${account.code} - ${account.name}`
  }));
  const title = (
    <div className="flex items-center gap-2">
      {isEditing ? "Edit Opening Balance" : "Record Opening Balance"}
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
          ? "Review the dated opening balance entry for the selected cash or bank account."
          : isEditing
            ? "Update the dated opening balance entry for the selected cash or bank account."
            : "Enter the initial balance for an account. This will create a journal entry with an offset to Owner Capital."
      }
      maxWidth="md"
    >
      {isLoadingDetails ? (
        <div className="space-y-4 py-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal h-11", !date && "text-muted-foreground")}
                    disabled={isSaving || readOnly}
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
              <Label>Opening Balance (PKR) *</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                {...register("amount")}
                className="h-11 font-mono"
                disabled={isSaving || readOnly}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Select Account *</Label>
            <Command
              value={accountId}
              onValueChange={value => setValue("accountId", value)}
              options={accountOptions}
              placeholder="Search accounts..."
              searchPlaceholder="Type code or name..."
              disabled={isSaving || readOnly}
            />
          </div>
          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Textarea
              {...register("notes")}
              placeholder="e.g., Initial bank balance as of year start"
              className="resize-none"
              rows={3}
              disabled={isSaving || readOnly}
            />
          </div>
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
              className="flex-1 h-11"
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type={readOnly ? "button" : "submit"}
              className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
              disabled={isSaving}
              onClick={readOnly ? () => onOpenChange(false) : undefined}
            >
              {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {readOnly ? "Close" : isEditing ? "Save Changes" : "Save Balance"}
            </Button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
