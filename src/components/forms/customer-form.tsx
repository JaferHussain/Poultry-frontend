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
import { PartyAccountsEditor, saveDraftAccounts, type AccountDraft } from "@/components/party-accounts";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { getBusinessModeBadgeClassName } from "@/lib/business-mode";
import { openMessageComposer } from "@/components/message-composer";
import {
  EMPTY_NEW_PARTY_ADVANCE,
  NewPartyAdvance,
  newPartyAdvanceError,
  newPartyAdvancePayload,
  type NewPartyAdvanceValue
} from "@/components/forms/new-party-advance";
import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";
const customerSchema = z.object({
  type: z.enum(["SHOP", "COMPANY", "INDIVIDUAL"]),
  name: z.string().min(2, "Name required"),
  phonesText: z.string().optional(),
  city: z.string().optional(),
  area: z.string().optional(),
  creditLimit: z.string().optional(),
  paymentTerms: z.string().optional(),
  gstStrn: z.string().optional()
});
export function CustomerForm({
  open,
  onOpenChange,
  customer
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  customer?: any;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [accountDrafts, setAccountDrafts] = useState<AccountDraft[]>([]);
  const [advance, setAdvance] = useState<NewPartyAdvanceValue>(EMPTY_NEW_PARTY_ADVANCE);
  const router = useRouter();
  const { mode } = useBusinessMode();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<z.infer<typeof customerSchema>>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      type: "SHOP"
    }
  });
  const customerType = watch("type");
  useEffect(() => {
    if (customer) {
      setValue("type", customer.type);
      setValue("name", customer.name);
      setValue("phonesText", customer.phones?.join(", ") || "");
      setValue("city", customer.city || "");
      setValue("area", customer.area || "");
      setValue("creditLimit", customer.creditLimit?.toString() || "");
      setValue("paymentTerms", customer.paymentTerms || "");
      setValue("gstStrn", customer.gstStrn || "");
    } else {
      setAdvance(EMPTY_NEW_PARTY_ADVANCE);
      reset({
        type: "SHOP",
        name: "",
        phonesText: "",
        city: "",
        area: "",
        creditLimit: "",
        paymentTerms: "",
        gstStrn: ""
      });
    }
    setAccountDrafts([]);
  }, [customer, setValue, reset]);
  const onSubmit = async values => {
    const advanceError = customer ? null : newPartyAdvanceError(advance);
    if (advanceError) {
      toast.error(advanceError);
      return;
    }
    setIsSaving(true);
    try {
      const phones = (values.phonesText || "")
        .split(/[\n,]+/)
        .map(phone => phone.trim())
        .filter(Boolean);
      const response = await fetch(customer ? `/api/customers/${customer.id}` : "/api/customers", {
        method: customer ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...values,
          phones,
          creditLimit: values.creditLimit ? parseFloat(values.creditLimit) : null,
          mode: customer ? customer.mode : mode,
          advance: customer ? undefined : newPartyAdvancePayload(advance)
        })
      });
      if (!response.ok) {
        throw Error(
          await getErrorMessageFromResponse(response, `Failed to ${customer ? "update" : "create"} customer`)
        );
      }
      toast.success(
        customer
          ? "Customer updated successfully"
          : advance.on
            ? "Customer created with their advance"
            : "Customer created successfully"
      );
      const created = customer ? null : await response.json().catch(() => null);
      if (created?.id && accountDrafts.length) await saveDraftAccounts("CUSTOMER", created.id, accountDrafts, mode);
      reset();
      setAdvance(EMPTY_NEW_PARTY_ADVANCE);
      onOpenChange(false);
      router.refresh();
      // New account with a number: offer the welcome message (one tap to WhatsApp/SMS).
      if (created?.id && phones.length > 0) openMessageComposer("welcome-customer", created.id);
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${customer ? "update" : "create"} customer`));
    } finally {
      setIsSaving(false);
    }
  };
  const customerMode = customer?.mode || mode;
  const title = (
    <div className="flex items-center gap-2">
      {customer ? "Edit Customer" : "Add New Customer"}
      <span
        className={cn(
          "text-xs px-2 py-0.5 rounded-full font-medium border",
          getBusinessModeBadgeClassName(customerMode)
        )}
      >
        {customerMode}
      </span>
    </div>
  );
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={customer ? "Update customer information" : "Create a new customer for sales transactions"}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
        <div className="space-y-4 flex-1 overflow-y-auto pb-6">
          <div className="space-y-2">
            <Label>Customer Type *</Label>
            <Select value={customerType} onValueChange={value => setValue("type", value as z.infer<typeof customerSchema>["type"])}>
              <SelectTrigger className="glass h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="glass-card">
                <SelectItem value="SHOP">Shop</SelectItem>
                <SelectItem value="COMPANY">Company</SelectItem>
                <SelectItem value="INDIVIDUAL">Individual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Name *</Label>
            <Input {...register("name")} placeholder="Enter name" className="glass h-11" />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Phone Number(s)</Label>
            <Input {...register("phonesText")} placeholder="03001234567, 03111234567" className="glass h-11" />
            <p className="text-xs text-muted-foreground">Separate multiple numbers with commas</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>City</Label>
              <Input {...register("city")} placeholder="e.g., Lahore" className="glass h-11" />
            </div>
            <div className="space-y-2">
              <Label>Area</Label>
              <Input {...register("area")} placeholder="e.g., Gulberg" className="glass h-11" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Credit Limit</Label>
              <Input {...register("creditLimit")} type="number" step="0.01" placeholder="0.00" className="glass h-11" />
            </div>
            <div className="space-y-2">
              <Label>Payment Terms</Label>
              <Input {...register("paymentTerms")} placeholder="e.g., Net 30" className="glass h-11" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>GST / STRN</Label>
            <Input {...register("gstStrn")} placeholder="Optional" className="glass h-11" />
          </div>
          <PartyAccountsEditor
            partyType="CUSTOMER"
            partyId={customer?.id}
            drafts={accountDrafts}
            onDraftsChange={setAccountDrafts}
            mode={customer?.mode || mode}
          />
          {!customer && <NewPartyAdvance partyType="customer" value={advance} onChange={setAdvance} />}
          <p className="text-xs text-muted-foreground">
            Old balances from before using this system are set from the customer list with the wallet button (opening balance).
          </p>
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
            {customer ? "Update" : "Create"}
            {" Customer"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
