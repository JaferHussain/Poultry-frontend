import * as React from "react";
import { format } from "date-fns";
import { useSettings } from "@/contexts/settings-context";
export function PrintHeader({
  title,
  subtitle,
  filters,
  leftContent,
  rightContent,
  companyInfo
}: {
  title?: string;
  subtitle?: any;
  filters?: Record<string, any>;
  leftContent?: React.ReactNode;
  rightContent?: React.ReactNode;
  companyInfo?: any;
}) {
  const { settings } = useSettings();
  const company = companyInfo || {
    name: settings.companyName,
    address: settings.companyAddress,
    phone: settings.companyPhone,
    email: settings.companyEmail
  };
  const companyName = company.name || "Poultry ERP";
  return (
    <div className="print:block hidden print-header mb-6 border-b-2 border-black pb-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold uppercase tracking-wide">{companyName}</h1>
        {company?.address && <p className="text-sm text-gray-600">{company.address}</p>}
        <div className="flex justify-center gap-4 text-xs text-gray-500 mt-1">
          {company?.phone && (
            <span>
              {"Phone: "}
              {company.phone}
            </span>
          )}
          {company?.email && (
            <span>
              {"Email: "}
              {company.email}
            </span>
          )}
        </div>
        <h2 className="text-xl font-semibold mt-4">{title}</h2>
        {subtitle && <h3 className="text-md text-muted-foreground mt-1">{subtitle}</h3>}
        <div className="flex justify-between items-end mt-4 text-xs text-muted-foreground">
          <div className="text-left">
            <p>
              {"Generated: "}
              {format(new Date(), "PPpp")}
            </p>
          </div>
          <div className="text-right" />
        </div>
      </div>
      {(leftContent || rightContent) && (
        <div className="flex justify-between items-start mt-6 border-t pt-4">
          <div className="text-left w-1/2 pr-4">{leftContent}</div>
          <div className="text-right w-1/2 pl-4">{rightContent}</div>
        </div>
      )}
      {filters && Object.keys(filters).length > 0 && (
        <div className="mt-4 text-sm border-t pt-2">
          {!leftContent && !rightContent && <span className="font-semibold">{"Filters: "}</span>}
          {Object.entries(filters).map(([key, value]) =>
            value ? (
              <span key={key} className="mr-4">
                <span className="font-medium capitalize">{key.replace(/([A-Z])/g, " $1").trim()}:</span> {String(value)}
              </span>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}
