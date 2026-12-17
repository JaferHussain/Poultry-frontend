import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
export function DatePicker({
  date,
  onDateChange,
  placeholder = "Pick a date",
  className,
  disabled = false
}: {
  date?: Date;
  onDateChange: (date: Date | undefined) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={disabled ? undefined : setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-full justify-start text-left font-normal h-11", !date && "text-muted-foreground", className)}
          disabled={disabled}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, "PPP") : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={selected => {
            onDateChange(selected || undefined);
            setOpen(false);
          }}
          defaultMonth={date}
          initialFocus
        />
        <div className="p-3 border-t flex flex-col gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full h-9 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
            onClick={() => {
              onDateChange(new Date());
              setOpen(false);
            }}
            disabled={disabled}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full h-9 text-muted-foreground hover:text-red-600 hover:bg-red-50"
            onClick={() => {
              onDateChange(undefined);
              setOpen(false);
            }}
            disabled={disabled}
          >
            Clear
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
