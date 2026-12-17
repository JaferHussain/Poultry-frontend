import { Plus, Search, LoaderCircle, X, Truck, User, SquarePen, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { FilterToggle } from "@/components/filter-toggle";
import { VehicleForm } from "@/components/forms/vehicle-form";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
function VehicleList({
  vehicles,
  session,
  onDelete
}: {
  vehicles?: any[];
  session?: any;
  onDelete?: (...args: any[]) => any;
}) {
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [archiveId, setArchiveId] = useState(null);
  const [archiveName, setArchiveName] = useState("");
  const canEdit = hasPermission(session, PERMISSIONS.VEHICLES, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.VEHICLES, "canDelete");
  if (vehicles.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p>No vehicles found</p>
          <p className="text-sm mt-1">Create your first vehicle to get started</p>
        </CardContent>
      </Card>
    );
  } else {
    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((vehicle, index) => (
            <Card
              key={vehicle.id}
              className="glass-card hover:shadow-xl transition-all duration-300 animate-in"
              style={{
                animationDelay: `${index * 50}ms`
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{vehicle.vehicleNumber}</CardTitle>
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Truck className="h-3.5 w-3.5" />
                      <span>{vehicle.vehicleType}</span>
                    </div>
                  </div>
                  <Badge variant={vehicle.isActive ? "default" : "secondary"} className="shrink-0">
                    {vehicle.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {vehicle.capacityKg > 0 && (
                  <div className="p-2 rounded-lg bg-linear-to-br from-blue-500/10 to-cyan-600/10">
                    <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                      {"Capacity: "}
                      {vehicle.capacityKg.toFixed(0)}
                      {" KG"}
                    </p>
                  </div>
                )}
                {vehicle.driverName && (
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{vehicle.driverName}</span>
                  </div>
                )}
                <div className="flex gap-2 mt-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setEditingVehicle(vehicle);
                        setIsFormOpen(true);
                      }}
                    >
                      <SquarePen className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setArchiveId(vehicle.id);
                        setArchiveName(vehicle.vehicleNumber);
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Archive
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <VehicleForm
          open={isFormOpen}
          onOpenChange={open => {
            setIsFormOpen(open);
            if (!open) {
              setEditingVehicle(null);
            }
          }}
          vehicle={editingVehicle}
        />
        <ArchiveDialog
          open={!!archiveId}
          onOpenChange={open => !open && setArchiveId(null)}
          type="vehicle"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </>
    );
  }
}
export default function VehiclesClient({
  vehicles,
  total,
  page,
  pageSize,
  session
}: {
  vehicles?: any[];
  total?: number;
  page?: number;
  pageSize?: number;
  session?: any;
}) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const { setFilter, setPage, setPageSize, clearFilters, getFilter } = useUrlFilters();
  const [showFilters, setShowFilters] = useState(false);
  const [searchValue, setSearchValue] = useState(getFilter("search"));
  const canCreate = hasPermission(session, PERMISSIONS.VEHICLES, "canCreate");
  const totalPages = Math.ceil(total / pageSize);
  const activeFilters = {
    type: getFilter("type")
  };
  const activeFilterCount = Object.values(activeFilters).filter(value => value).length;
  const handleDelete = async id => {
    try {
      const response = await fetch(`/api/vehicles/${id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive vehicle");
      }
      toast.success("Vehicle archived successfully");
      setPage(1);
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Vehicles</h1>
          <p className="text-muted-foreground mt-1">
            Manage transportation vehicles ({total}
            {" total)"}
          </p>
        </div>
        <div className="flex gap-2">
          <FilterToggle
            showFilters={showFilters}
            onToggle={() => setShowFilters(!showFilters)}
            activeCount={activeFilterCount}
            onClear={clearFilters}
          />
          {canCreate && (
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Vehicle
            </Button>
          )}
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search vehicles..."
          value={searchValue}
          onChange={event => {
            let timeout;
            const value = event.target.value;
            setSearchValue(value);
            setIsSearching(true);
            timeout = setTimeout(() => {
              setFilter("search", value);
              setIsSearching(false);
            }, 300);
            return () => clearTimeout(timeout);
          }}
          className="pl-10 pr-10 h-11"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
          {searchValue ? (
            isSearching ? (
              <LoaderCircle className="h-5 w-5 animate-spin text-emerald-600" />
            ) : (
              <button
                onClick={() => {
                  setSearchValue("");
                  clearFilters();
                }}
                className="p-1 hover:bg-muted cursor-pointer rounded-full transition-colors"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )
          ) : null}
        </div>
      </div>
      {showFilters && (
        <div className="glass-card p-4 rounded-lg space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                key: "type",
                label: "Vehicle Type",
                options: [
                  {
                    value: "TRUCK",
                    label: "Truck"
                  },
                  {
                    value: "VAN",
                    label: "Van"
                  },
                  {
                    value: "PICKUP",
                    label: "Pickup"
                  }
                ]
              }
            ].map(filter => (
              <div key={filter.key} className="space-y-2">
                <label className="text-sm font-medium">{filter.label}</label>
                <Command
                  value={activeFilters[filter.key] || "all"}
                  onValueChange={value => setFilter(filter.key, value)}
                  options={[
                    {
                      value: "all",
                      label: "All"
                    },
                    ...(filter.options || [])
                  ]}
                  placeholder={`Select ${filter.label.toLowerCase()}...`}
                  searchPlaceholder={`Search ${filter.label.toLowerCase()}...`}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>All Vehicles</CardTitle>
        </CardHeader>
        <CardContent>
          <VehicleList vehicles={vehicles} session={session} onDelete={handleDelete} />
        </CardContent>
      </Card>
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      <VehicleForm open={isCreateOpen} onOpenChange={setIsCreateOpen} />
    </div>
  );
}
