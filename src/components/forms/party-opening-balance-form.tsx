import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { formatDateForInput } from "@/lib/date-format";
import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";
export function PartyOpeningBalanceForm({
  open,
  onOpenChange,
  partyType,
  party
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  partyType?: any;
  party?: any;
}) {
  const router = useRouter();
  const { mode } = useBusinessMode();
  const [isSaving, setIsSaving] = useState(false);
  const [openingBalanceDate, setOpeningBalanceDate] = useState(new Date());
  const { register, handleSubmit, reset, setValue } = useForm<any>({
    defaultValues: {
      amount: ""
    }
  });
  useEffect(() => {
    if (open) {
      setValue("amount", party?.openingBalance?.toString() || "");
      setOpeningBalanceDate(party?.openingBalanceDate ? new Date(party.openingBalanceDate) : new Date());
    }
  }, [open, party, setValue]);
  const partyMode = party?.mode || mode;
  const partyLabel = partyType === "vendor" ? "Vendor" : "Customer";
  const onSubmit = async values => {
    if (!party) {
      return;
    }
    const amount = values.amount.trim() === "" ? 0 : Number.parseFloat(values.amount.trim());
    if (Number.isNaN(amount)) {
      toast.error("Please enter a valid opening balance amount");
      return;
    }
    if (amount !== 0 && !openingBalanceDate) {
      toast.error("Please select an effective date");
      return;
    }
    setIsSaving(true);
    try {
      const url =
        partyType === "vendor"
          ? `/api/vendors/${party.id}/opening-balance?mode=${partyMode}`
          : `/api/customers/${party.id}/opening-balance?mode=${partyMode}`;
      const response = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount,
          date: amount === 0 ? null : formatDateForInput(openingBalanceDate),
          mode: partyMode
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to update opening balance"));
      }
      toast.success(amount === 0 ? `${partyLabel} opening balance cleared` : `${partyLabel} opening balance saved`);
      reset({
        amount: amount === 0 ? "" : amount.toString()
      });
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update opening balance"));
    } finally {
      setIsSaving(false);
    }
  };
  const title = (
    <div className="flex items-center gap-2">
      {partyLabel}
      {" Opening Balance"}
      <span
        className={cn("text-xs px-2 py-0.5 rounded-full font-medium border", getBusinessModeBadgeClassName(partyMode))}
      >
        {partyMode}
      </span>
    </div>
  );
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={
        party
          ? `Set the dated opening balance for ${party.name}. This balance will be applied from the selected date onward.`
          : `Set the dated opening balance for this ${partyType}.`
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
        <div className="space-y-2">
          <Label>{partyLabel}</Label>
          <Input value={party?.name || ""} readOnly className="h-11 bg-muted/30" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Opening Balance</Label>
            <Input {...register("amount")} type="number" step="0.01" placeholder="0.00" className="h-11" />
            <p className="text-xs text-muted-foreground">
              {partyType === "vendor"
                ? "Positive = payable to vendor, negative = advance to vendor"
                : "Positive = receivable from customer, negative = advance from customer"}
            </p>
            <p className="text-xs text-muted-foreground">Enter `0` to clear the opening balance.</p>
          </div>
          <div className="space-y-2">
            <Label>Effective Date</Label>
            <DatePicker date={openingBalanceDate} onDateChange={setOpeningBalanceDate} placeholder="Pick a date" />
            <p className="text-xs text-muted-foreground">
              Use the date immediately before your first operational entries.
            </p>
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1 h-11"
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="submit" className="flex-1 h-11" disabled={isSaving}>
            {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Save Opening Balance
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
