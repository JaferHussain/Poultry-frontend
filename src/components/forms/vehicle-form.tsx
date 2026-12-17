import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";
const vehicleSchema = z.object({
  vehicleNumber: z.string().min(2, "Vehicle number must be atleast 2 characters"),
  vehicleType: z.string().min(2, "Vehicle type required"),
  capacityKg: z.string().optional(),
  driverName: z.string().optional()
});
export function VehicleForm({
  open,
  onOpenChange,
  vehicle
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  vehicle?: any;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const { mode } = useBusinessMode();
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset
  } = useForm<z.infer<typeof vehicleSchema>>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      vehicleType: "Truck"
    }
  });
  const vehicleType = watch("vehicleType");
  useEffect(() => {
    if (vehicle) {
      setValue("vehicleNumber", vehicle.vehicleNumber);
      setValue("vehicleType", vehicle.vehicleType);
      setValue("capacityKg", vehicle.capacityKg?.toString() || "");
      setValue("driverName", vehicle.driverName || "");
    } else {
      reset({
        vehicleType: "Truck"
      });
    }
  }, [vehicle, setValue, reset]);
  const onSubmit = async values => {
    setIsSaving(true);
    try {
      const response = await fetch(vehicle ? `/api/vehicles/${vehicle.id}` : "/api/vehicles", {
        method: vehicle ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...values,
          vehicleNumber: values.vehicleNumber.trim(),
          vehicleType: values.vehicleType.trim(),
          driverName: values.driverName?.trim() || null,
          capacityKg: values.capacityKg ? parseFloat(values.capacityKg) : 0,
          mode: vehicle ? vehicle.mode : mode
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, `Failed to ${vehicle ? "update" : "create"} vehicle`));
      }
      toast.success(`Vehicle ${vehicle ? "updated" : "created"} successfully`);
      reset();
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${vehicle ? "update" : "create"} vehicle`));
    } finally {
      setIsSaving(false);
    }
  };
  const vehicleMode = vehicle?.mode || mode;
  const title = (
    <div className="flex items-center gap-2">
      {vehicle ? "Edit Vehicle" : "Add New Vehicle"}
      <span
        className={cn(
          "text-xs px-2 py-0.5 rounded-full font-medium border",
          getBusinessModeBadgeClassName(vehicleMode)
        )}
      >
        {vehicleMode}
      </span>
    </div>
  );
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={vehicle ? "Update vehicle information" : "Register a new vehicle for transportation"}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
        <div className="space-y-4 flex-1 overflow-y-auto pb-6">
          <div className="space-y-2">
            <Label>Vehicle Number *</Label>
            <Input {...register("vehicleNumber")} placeholder="e.g., ABC-123" className="glass h-11" />
            {errors.vehicleNumber && <p className="text-sm text-destructive">{errors.vehicleNumber.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Vehicle Type *</Label>
            <Select value={vehicleType} onValueChange={value => setValue("vehicleType", value)}>
              <SelectTrigger className="glass h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="glass-card">
                <SelectItem value="Truck">Truck</SelectItem>
                <SelectItem value="Pickup">Pickup</SelectItem>
                <SelectItem value="Van">Van</SelectItem>
                <SelectItem value="Motorcycle">Motorcycle</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
            {errors.vehicleType && <p className="text-sm text-destructive">{errors.vehicleType.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Capacity (KG)</Label>
            <Input
              {...register("capacityKg")}
              type="number"
              step="0.01"
              placeholder="Optional"
              className="glass h-11"
            />
          </div>
          <div className="space-y-2">
            <Label>Driver Name</Label>
            <Input {...register("driverName")} placeholder="Optional" className="glass h-11" />
          </div>
        </div>
        <div className="sticky bottom-0 flex gap-3 px-6 py-4 bg-background border-t">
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
            type="submit"
            className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            disabled={isSaving}
          >
            {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            {vehicle ? "Update" : "Create"}
            {" Vehicle"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
