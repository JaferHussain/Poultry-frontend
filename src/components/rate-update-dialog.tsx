import { Calculator, LoaderCircle } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { roundProduct } from "@/lib/accounting/rounding";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName, getBusinessModeDisplayLabel } from "@/lib/business-mode";
import { useRouter } from "@/lib/navigation";
import { formatWeight, formatCurrency } from "@/lib/utils";
export function RateUpdateDialog({
  open,
  onOpenChange,
  mode,
  type,
  selectedRecords,
  suggestedRate,
  onSuccess
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  mode?: string;
  type?: string;
  selectedRecords?: any[];
  suggestedRate?: any;
  onSuccess?: (...args: any[]) => any;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [rate, setRate] = useState("");
  const router = useRouter();
  const { setIsBusy } = useBusinessMode();
  useEffect(() => {
    if (open) {
      setRate(suggestedRate !== null && Number.isFinite(suggestedRate) ? suggestedRate.toFixed(2) : "");
    } else {
      setRate("");
    }
  }, [open, suggestedRate]);
  const totalWeight = useMemo(
    () => selectedRecords.reduce((total, record) => total + Number(record.weightKg || 0), 0),
    [selectedRecords]
  );
  const handleApply = async () => {
    const newRate = Number(rate);
    if (!Number.isFinite(newRate) || newRate <= 0) {
      toast.error("Please enter a valid rate greater than zero");
      return;
    }
    if (selectedRecords.length === 0) {
      toast.error(`Please select at least one ${type}`);
      return;
    }
    setIsSaving(true);
    setIsBusy(true);
    const failures = [];
    let updatedCount = 0;
    try {
      for (let record of selectedRecords) {
        const url =
          type === "purchase"
            ? `/api/b2c-purchase/${record.id}?mode=${mode}`
            : `/api/b2c-sale/${record.id}?mode=${mode}`;
        const body =
          type === "purchase"
            ? {
                ratePerKg: newRate,
                totalCost: roundProduct(Number(record.weightKg), newRate),
                mode
              }
            : {
                ratePerKg: newRate,
                totalAmount: roundProduct(Number(record.weightKg), newRate),
                mode
              };
        const response = await fetch(url, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        });
        if (!response.ok) {
          failures.push(
            `${record.documentNumber}: ${await getErrorMessageFromResponse(response, `Failed to update ${type} rate`)}`
          );
          continue;
        }
        updatedCount += 1;
      }
      if (updatedCount > 0) {
        toast.success(`Updated rate for ${updatedCount} ${type}${updatedCount === 1 ? "" : "s"}`);
      }
      if (failures.length > 0) {
        const summary = failures.slice(0, 3).join(" | ");
        toast.error(
          updatedCount > 0
            ? `${failures.length} ${type}${failures.length === 1 ? "" : "s"} failed: ${summary}`
            : summary
        );
      }
      if (updatedCount > 0) {
        window.dispatchEvent(new Event("refresh-global-search"));
        onSuccess?.();
        onOpenChange(false);
        router.refresh();
      }
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to update ${type} rates`));
    } finally {
      setIsSaving(false);
      setIsBusy(false);
    }
  };
  const title = (
    <div className="flex items-center gap-3">
      <span>
        {"Bulk Update "}
        {type === "purchase" ? "Purchase" : "Sale"}
        {" Rate"}
      </span>
      <Badge variant="outline" className={getBusinessModeBadgeClassName(mode)}>
        {getBusinessModeDisplayLabel(mode)}
      </Badge>
    </div>
  );
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={`Apply one rate to ${selectedRecords.length} selected ${type}${selectedRecords.length === 1 ? "" : "s"}. Each record will be recalculated through the existing accounting update flow.`}
      maxWidth="md"
    >
      <div className="space-y-6">
        <div className="rounded-xl border bg-muted/30 p-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium">
              {"Selected "}
              {type}
              {selectedRecords.length === 1 ? "" : "s"}:
            </span>
            <Badge variant="outline">{selectedRecords.length}</Badge>
            <span className="font-medium">Combined Weight:</span>
            <Badge variant="outline">{formatWeight(totalWeight)}</Badge>
          </div>
        </div>
        <Separator />
        <div className="space-y-4">
          {suggestedRate !== null && Number.isFinite(suggestedRate) && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    <Calculator className="h-4 w-4" />
                    Filtered Average Rate
                  </div>
                  <p className="text-lg font-semibold text-foreground">{formatCurrency(suggestedRate)}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRate(suggestedRate.toFixed(2))}
                  disabled={isSaving}
                >
                  Use Average
                </Button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="bulk-rate-input" className="text-sm font-semibold">
              New Rate per KG
            </Label>
            <Input
              id="bulk-rate-input"
              type="number"
              min="0"
              step="0.01"
              value={rate}
              onChange={event => setRate(event.target.value)}
              placeholder="Enter rate per KG"
              className="h-11"
              disabled={isSaving}
            />
          </div>
        </div>
        <div className="flex gap-3">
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
            type="button"
            onClick={handleApply}
            disabled={isSaving || !rate.trim()}
            className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
          >
            {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            {isSaving ? "Updating..." : "Update Rate"}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
