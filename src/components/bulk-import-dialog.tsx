import * as React from "react";
import { Upload, Download, FileText, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useBusinessMode } from "@/contexts/business-mode-context";
import { useRouter } from "@/lib/navigation";
export function BulkImportDialog({ type, trigger }: { type?: string; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const router = useRouter();
  const { mode } = useBusinessMode();
  const handleImport = async () => {
    if (!file) {
      return;
    }
    setIsImporting(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);
    formData.append("mode", mode);
    try {
      const response = await fetch("/api/bulk-import", {
        method: "POST",
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        toast.success(`Imported ${data.count} ${type} successfully`);
        setOpen(false);
        setFile(null);
        router.refresh();
      } else {
        toast.error(data.error || "Import failed");
      }
    } catch (error) {
      toast.error("Import failed");
    } finally {
      setIsImporting(false);
    }
  };
  return (
    <>
      {trigger ? (
        <div onClick={() => setOpen(true)}>{trigger}</div>
      ) : (
        <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
          <Upload className="h-4 w-4 mr-2" />
          Import
        </Button>
      )}
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title={`Bulk Import ${type === "vendors" ? "Vendors" : "Customers"}`}
        description="Upload a CSV file to import multiple records at once"
      >
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Step 1: Download Template</Label>
              <Button
                variant="outline"
                onClick={() => {
                  const templateBlob = new Blob(
                    [
                      (type === "vendors"
                        ? ["personName", "companyName", "phone", "city"]
                        : ["name", "type", "phone", "city", "creditLimit"]
                      ).join(",")
                    ],
                    {
                      type: "text/csv"
                    }
                  );
                  const url = URL.createObjectURL(templateBlob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = `${type}-template.csv`;
                  link.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full h-11 justify-start"
              >
                <Download className="h-4 w-4 mr-2" />
                Download CSV Template
              </Button>
              <p className="text-xs text-muted-foreground">
                Download the template, fill in your data, and upload it below
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Step 2: Upload File</Label>
              <div className="relative">
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={event => {
                    if (event.target.files?.[0]) {
                      setFile(event.target.files[0]);
                    }
                  }}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload">
                  <div className="flex items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:border-emerald-500 transition-colors">
                    <div className="text-center">
                      <FileText className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm font-medium">{file ? file.name : "Click to select file"}</p>
                      <p className="text-xs text-muted-foreground mt-1">CSV or Excel files only</p>
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1 h-11"
              disabled={isImporting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              disabled={!file || isImporting}
              className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            >
              {isImporting && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {isImporting ? "Importing..." : "Import"}
            </Button>
          </div>
        </div>
      </Drawer>
    </>
  );
}
