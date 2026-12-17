import { Phone, Plus, Search, LoaderCircle, X, User, Truck, SquarePen, Trash2, Share2 } from "lucide-react";
import { openMessageComposer } from "@/components/message-composer";
import { useState } from "react";
import { toast } from "sonner";
import { ArchiveDialog } from "@/components/archive-dialog";
import { FilterToggle } from "@/components/filter-toggle";
import { EmployeeForm } from "@/components/forms/employee-form";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Command } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import { formatCurrency } from "@/lib/utils";
function EmployeeList({
  employees,
  session,
  onEdit,
  onDelete
}: {
  employees?: any;
  session?: any;
  onEdit?: (...args: any[]) => any;
  onDelete?: (...args: any[]) => any;
}) {
  const [archiveId, setArchiveId] = useState(null);
  const [archiveName, setArchiveName] = useState("");
  const canEdit = hasPermission(session, PERMISSIONS.EMPLOYEES, "canEdit");
  const canDelete = hasPermission(session, PERMISSIONS.EMPLOYEES, "canDelete");
  if (employees.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No employees found</p>
        <p className="text-sm mt-1">Add your first employee to get started</p>
      </div>
    );
  } else {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {employees.map((employee, index) => (
          <Card
            key={employee.id}
            className="glass-card hover:shadow-xl transition-all duration-300 animate-in"
            style={{
              animationDelay: `${index * 50}ms`
            }}
          >
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{employee.name}</CardTitle>
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <User className="h-3.5 w-3.5" />
                    <span>{employee.role}</span>
                  </div>
                </div>
                <Badge variant={employee.isActive ? "default" : "secondary"} className="shrink-0">
                  {employee.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground" />
                {employee.phone ? (
                  <a href={`tel:${employee.phone}`} className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline" title="Call">
                    {employee.phone}
                  </a>
                ) : (
                  <span className="font-medium">{employee.phone}</span>
                )}
              </div>
              {employee.vehicle && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Truck className="h-4 w-4" />
                  <span>{employee.vehicle.vehicleNumber}</span>
                </div>
              )}
              <div className="p-2 rounded-lg bg-linear-to-br from-emerald-500/10 to-teal-600/10">
                <p className="text-xs text-muted-foreground mb-1">
                  {employee.salaryType}
                  {" Salary"}
                </p>
                <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(employee.salaryAmount)}
                </p>
              </div>
              <div className="flex gap-2 mt-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => openMessageComposer("welcome-employee", employee.id)}>
                  <Share2 className="h-4 w-4 mr-2 text-emerald-600" />
                  Share
                </Button>
                {canEdit && onEdit && (
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => onEdit(employee)}>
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
                      setArchiveId(employee.id);
                      setArchiveName(employee.name);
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
        <ArchiveDialog
          open={!!archiveId}
          onOpenChange={open => !open && setArchiveId(null)}
          type="employee"
          id={archiveId || ""}
          itemName={archiveName}
          onConfirm={() => archiveId && onDelete?.(archiveId)}
        />
      </div>
    );
  }
}
export default function EmployeesClient({
  employees,
  total,
  page,
  pageSize,
  vehicles,
  session
}: {
  employees?: any;
  total?: number;
  page?: number;
  pageSize?: number;
  vehicles?: any;
  session?: any;
}) {
  const [isSearching, setIsSearching] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const { setFilter, setPage, setPageSize, clearFilters, getFilter } = useUrlFilters();
  const [showFilters, setShowFilters] = useState(false);
  const [searchValue, setSearchValue] = useState(getFilter("search"));
  const canCreate = hasPermission(session, PERMISSIONS.EMPLOYEES, "canCreate");
  const canEdit = hasPermission(session, PERMISSIONS.EMPLOYEES, "canEdit");
  const totalPages = Math.ceil(total / pageSize);
  const activeFilters = {
    salaryType: getFilter("salaryType")
  };
  const activeFilterCount = Object.values(activeFilters).filter(value => value).length;
  const handleDelete = async id => {
    try {
      const response = await fetch(`/api/employees/${id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error || "Failed to archive employee");
      }
      toast.success("Employee archived successfully");
      setPage(1);
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Employees</h1>
          <p className="text-muted-foreground mt-1">
            Manage employee records and salaries ({total}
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
              onClick={() => setIsFormOpen(true)}
              className="h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Employee
            </Button>
          )}
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search employees..."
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
                key: "salaryType",
                label: "Salary Type",
                options: [
                  {
                    value: "DAILY",
                    label: "Daily"
                  },
                  {
                    value: "WEEKLY",
                    label: "Weekly"
                  },
                  {
                    value: "MONTHLY",
                    label: "Monthly"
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
          <CardTitle>All Employees</CardTitle>
        </CardHeader>
        <CardContent>
          <EmployeeList
            employees={employees}
            session={session}
            onEdit={
              canEdit
                ? employee => {
                    setEditingEmployee(employee);
                    setIsFormOpen(true);
                  }
                : undefined
            }
            onDelete={handleDelete}
          />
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
      <EmployeeForm
        open={isFormOpen}
        onOpenChange={open => {
          setIsFormOpen(open);
          if (!open) {
            setEditingEmployee(null);
          }
        }}
        vehicles={vehicles}
        employee={editingEmployee}
      />
    </div>
  );
}
