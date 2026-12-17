import { TriangleAlert, LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction
} from "@/components/ui/alert-dialog";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getEntityLabel } from "@/lib/entity-labels";
export function ArchiveDialog({
  open,
  onOpenChange,
  onConfirm,
  type,
  id,
  itemName,
  mode
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  onConfirm?: (...args: any[]) => any;
  type?: string;
  id?: string;
  itemName?: string;
  mode?: string;
}) {
  const { mode: contextMode } = useBusinessMode();
  const [isLoading, setIsLoading] = useState(false);
  const [impact, setImpact] = useState<Record<string, any> | null>(null);
  const activeMode = mode || contextMode;
  useEffect(() => {
    if (open && id) {
      fetchImpact();
    } else {
      setImpact(null);
    }
  }, [open, id, type, activeMode]);
  const fetchImpact = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/archive/impact?type=${type}&id=${id}&mode=${activeMode}`);
      const data = await response.json();
      setImpact(data.impact);
    } catch (error) {
      console.error("Failed to fetch archive impact:", error);
    } finally {
      setIsLoading(false);
    }
  };
  const hasImpact = impact && Object.values(impact).some(count => count > 0);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <TriangleAlert className="h-5 w-5" />
            {"Archive "}
            {getEntityLabel(type)}?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              <div>
                {"This will archive "}
                <strong>{itemName}</strong>. Archived data will no longer be visible in active lists but will be
                preserved for audits.
              </div>
              {isLoading ? (
                <div className="flex items-center justify-center py-6 gap-3 text-sm text-muted-foreground animate-pulse">
                  <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
                  <span>Analyzing systematic dependencies...</span>
                </div>
              ) : impact && hasImpact ? (
                <div className="bg-amber-500/10 dark:bg-amber-500/5 p-4 rounded-xl border border-amber-500/20 dark:border-amber-500/10">
                  <div className="flex items-center gap-2 mb-3 text-amber-700 dark:text-amber-400">
                    <TriangleAlert className="h-4 w-4" />
                    <span className="text-sm font-bold uppercase tracking-wider">Systematic Impact</span>
                  </div>
                  <ul className="text-sm space-y-2 text-muted-foreground">
                    {Object.entries(impact).map(([key, count]) => {
                      if (Number(count) === 0 || key === "resultingStock" || key === "criticalWarning") {
                        return null;
                      }
                      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, firstChar => firstChar.toUpperCase());
                      return (
                        <li
                          key={key}
                          className="flex justify-between items-center border-b border-amber-500/10 pb-1 last:border-0 last:pb-0"
                        >
                          <span className="text-foreground/80">{label}</span>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{count}</span>
                        </li>
                      );
                    })}
                    {impact.resultingStock !== undefined && (
                      <li className="flex justify-between items-center border-b border-amber-500/10 pb-1">
                        <span className="text-foreground/80">Resulting Stock Balance</span>
                        <span
                          className={`font-mono font-bold ${impact.resultingStock < 0 ? "text-destructive" : "text-primary"}`}
                        >
                          {impact.resultingStock}
                          {" KG"}
                        </span>
                      </li>
                    )}
                    <li className="flex justify-between items-center pt-1">
                      <span className="text-foreground/80">Accounting Records</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold">
                        AUTO
                      </span>
                    </li>
                  </ul>
                  {impact.criticalWarning && (
                    <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                      <TriangleAlert className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                      <p className="text-[11px] text-destructive font-semibold leading-tight">
                        {impact.criticalWarning}
                      </p>
                    </div>
                  )}
                  <p className="text-[11px] mt-4 text-muted-foreground leading-relaxed italic border-t border-amber-500/10 pt-2">
                    Note: Related records shown above will be archived or detached automatically for this record type so
                    reports stay consistent.
                  </p>
                </div>
              ) : impact && !hasImpact ? (
                <div className="text-sm bg-emerald-500/10 dark:bg-emerald-500/5 p-4 rounded-xl border border-emerald-500/20 dark:border-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>No active related transactions will be affected.</span>
                </div>
              ) : null}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={event => {
              event.preventDefault();
              onConfirm();
              onOpenChange(false);
            }}
            disabled={isLoading}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Archive Record
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
