import { Funnel, X } from "lucide-react";
import { Button } from "@/components/ui/button";
export function FilterToggle({
  showFilters,
  onToggle,
  activeCount,
  onClear
}: {
  showFilters?: boolean;
  onToggle?: (...args: any[]) => any;
  activeCount?: number;
  onClear?: (...args: any[]) => any;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" onClick={onToggle} className="h-11">
        <Funnel className="h-4 w-4 mr-2" />
        Filters
        {activeCount > 0 && (
          <span className="ml-2 px-2 py-0.5 text-xs bg-emerald-500 text-white rounded-full">{activeCount}</span>
        )}
      </Button>
      {activeCount > 0 && (
        <Button variant="ghost" size="sm" onClick={onClear} className="h-9">
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
