import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatDistanceToNow, format } from "date-fns";
import {
  Plus,
  Building2,
  Database,
  ExternalLink,
  EyeOff,
  Eye,
  History,
  Trash2,
  FileUp,
  Download,
  RotateCcw,
  Shield,
  SquarePen,
  PowerOff,
  Power,
  ShieldCheck,
  TriangleAlert,
  SquareCheckBig,
  ChevronDown,
  ChevronRight,
  Settings2,
  CircleQuestionMark,
  Check,
  Copy,
  Landmark,
  FileText,
  Pencil,
  LoaderCircle,
  Share2
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import Link from "@/components/link";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Command } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useSettings } from "@/contexts/settings-context";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { useRouter } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-utils";
import { PERMISSIONS } from "@/lib/permissions";
import {
  SETTINGS_PERMISSION_LIST,
  SETTINGS_SECTIONS,
  SETTINGS_SECTION_PERMISSIONS,
  SETTINGS_SECTION_LABELS,
  type SettingsSection
} from "@/lib/settings-sections";
import { cn } from "@/lib/utils";
const userSchema = z.object({
  name: z.string().min(1, "Name required"),
  email: z.string().email("Invalid email"),
  phone: z.string().optional(),
  role: z.enum(["ADMIN", "MANAGER", "EDITOR", "VIEWER"]),
  password: z.string().min(6, "Password must be at least 6 characters").or(z.literal(""))
});
function UserFormDialog({
  open,
  onOpenChange,
  user,
  canAssignAdminRole = false,
  currentUserId
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  user?: any;
  canAssignAdminRole?: boolean;
  currentUserId?: string;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [role, setRole] = useState(user?.role || "EDITOR");
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset
  } = useForm<z.infer<typeof userSchema>>({
    resolver: zodResolver(userSchema),
    defaultValues: user || {}
  });
  const isFirstAdmin = user?.isFirstAdmin;
  const isSelf = !!user?.id && user.id === currentUserId;
  const canChangeRole = !isSelf;
  const roleOptions = [
    ...(canAssignAdminRole
      ? [
          {
            value: "ADMIN",
            label: "Admin - User Management"
          }
        ]
      : []),
    {
      value: "MANAGER",
      label: "Manager - Operations"
    },
    {
      value: "EDITOR",
      label: "Editor - Data Entry"
    },
    {
      value: "VIEWER",
      label: "Viewer - Read Only"
    }
  ];
  useEffect(() => {
    if (user) {
      reset(user);
      setRole(user.role);
    } else {
      reset({
        name: "",
        email: "",
        phone: "",
        role: "EDITOR",
        password: ""
      });
      setRole("EDITOR");
    }
  }, [user, reset]);
  const onSubmit = async values => {
    setIsSaving(true);
    try {
      const payload = {
        ...values,
        role
      };
      if (isFirstAdmin) {
        toast.error("First admin account is protected and cannot be modified");
        return;
      }
      if (user && !values.password) {
        delete payload.password;
      }
      const response = await fetch(user ? `/api/users/${user.id}` : "/api/users", {
        method: user ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        toast.error(await getErrorMessageFromResponse(response, "Failed to save user"));
        return;
      }
      toast.success(user ? "User updated successfully" : "User created successfully");
      reset();
      onOpenChange(false);
      window.location.reload();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save user"));
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={isFirstAdmin ? "Protected User" : user ? "Edit User" : "New User"}
      description={
        isFirstAdmin
          ? "First admin account cannot be changed from user management"
          : user
            ? "Update user information"
            : "Create a new user account"
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {isFirstAdmin ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
              This first admin account is protected. No profile or password changes are allowed here.
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input {...register("name")} className="h-11" placeholder="Full name" disabled={isSelf} />
                {isSelf && <p className="text-sm text-muted-foreground">You cannot change your own name.</p>}
                {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input
                  {...register("email")}
                  type="email"
                  className="h-11"
                  placeholder="email@example.com"
                  disabled={isSelf}
                />
                {isSelf && <p className="text-sm text-muted-foreground">You cannot change your own email.</p>}
                {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input {...register("phone")} className="h-11" placeholder="+92 300 1234567" />
              </div>
              <div className="space-y-2">
                <Label>Role *</Label>
                <Command
                  options={roleOptions}
                  value={role}
                  onValueChange={setRole}
                  placeholder="Select role"
                  disabled={!canChangeRole}
                />
                {!canChangeRole && <p className="text-sm text-muted-foreground">You cannot change your own role.</p>}
                {errors.role && <p className="text-sm text-red-500">{errors.role.message}</p>}
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label>{user ? "New Password (leave blank to keep current)" : "Password *"}</Label>
            <div className="relative">
              <Input
                {...register("password")}
                type={showPassword ? "text" : "password"}
                className="h-11 pr-10"
                placeholder="••••••••"
                disabled={isFirstAdmin}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center justify-center h-8 w-8"
                disabled={isFirstAdmin}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
          </div>
        </div>
        <div className="sticky bottom-0 flex gap-3 px-6 py-4 bg-background border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSaving || isFirstAdmin}
            className="flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
          >
            {isSaving ? "Saving..." : user ? "Update User" : "Create User"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
function UsersTable({
  users,
  onEdit,
  onPermissions,
  canEditUsers,
  canDeleteUsers,
  canManagePermissions,
  canImpersonateUsers,
  currentUserId,
  currentUserRole
}: {
  users?: any[];
  onEdit?: (...args: any[]) => any;
  onPermissions?: (...args: any[]) => any;
  canEditUsers?: boolean;
  canDeleteUsers?: boolean;
  canManagePermissions?: boolean;
  canImpersonateUsers?: boolean;
  currentUserId?: string;
  currentUserRole?: any;
}) {
  const [processingUserId, setProcessingUserId] = useState(null);
  const [isImpersonateOpen, setIsImpersonateOpen] = useState(false);
  const [impersonateTarget, setImpersonateTarget] = useState(null);
  const [onlineStatus, setOnlineStatus] = useState({});
  const [statusChangeUser, setStatusChangeUser] = useState(null);
  const fetchOnlineStatus = async () => {
    try {
      const response = await fetch("/api/users/online");
      if (response.ok) {
        const data = await response.json();
        setOnlineStatus(data);
      }
    } catch (error) {
      console.error("Failed to fetch online users:", error);
    }
  };
  useEffect(() => {
    fetchOnlineStatus();
    const interval = setInterval(fetchOnlineStatus, 30000);
    return () => clearInterval(interval);
  }, []);
  const toggleUserStatus = async (userId, isActive) => {
    setProcessingUserId(userId);
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          isActive: !isActive
        })
      });
      if (!response.ok) {
        toast.error(await getErrorMessageFromResponse(response, "Failed to update user status"));
        return;
      }
      toast.success(`User ${!isActive ? "activated" : "deactivated"} successfully`);
      window.location.reload();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update user status"));
    } finally {
      setProcessingUserId(null);
    }
  };
  const getRoleColor = role => {
    switch (role) {
      case "ADMIN":
        return "bg-blue-500";
      case "MANAGER":
        return "bg-emerald-500";
      case "EDITOR":
        return "bg-orange-500";
      default:
        return "bg-gray-500";
    }
  };
  const handleImpersonate = async () => {
    if (impersonateTarget) {
      setProcessingUserId(impersonateTarget.id);
      try {
        const response = await fetch("/api/impersonate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            targetUserId: impersonateTarget.id
          })
        });
        if (!response.ok) {
          toast.error(await getErrorMessageFromResponse(response, "Failed to impersonate user"));
          return;
        }
        toast.success(`Now viewing as ${impersonateTarget.name}`);
        window.location.href = "/dashboard";
      } catch (error) {
        toast.error(getErrorMessage(error, "Failed to impersonate user"));
        setProcessingUserId(null);
      } finally {
        setIsImpersonateOpen(false);
        setImpersonateTarget(null);
      }
    }
  };
  if (users.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No users found</p>
      </div>
    );
  } else {
    return (
      <>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Login</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map(user => {
                const isSelf = user.id === currentUserId;
                const isTargetAdmin = user.role === "ADMIN";
                const isCurrentAdmin = currentUserRole === "ADMIN";
                const canEditUser = canEditUsers && !user.isFirstAdmin && (isCurrentAdmin || !isTargetAdmin);
                const canDeleteUser =
                  canDeleteUsers && !isSelf && !user.isFirstAdmin && (isCurrentAdmin || !isTargetAdmin);
                return (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="relative">
                                <div
                                  className={`h-2.5 w-2.5 rounded-full ${onlineStatus[user.id] ? "bg-emerald-500 animate-pulse" : "bg-gray-300 dark:bg-gray-700"}`}
                                />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs">{onlineStatus[user.id] ? "Online" : "Offline"}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <span className="truncate max-w-37.5">{user.name}</span>
                        {isSelf && (
                          <Badge variant="outline" className="text-[10px] h-4">
                            You
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone || "-"}</TableCell>
                    <TableCell>
                      <Badge className={getRoleColor(user.role)}>{user.role}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.isActive ? "default" : "destructive"}>
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span
                        className="text-sm text-muted-foreground"
                        title={user.lastLoginAt ? format(new Date(user.lastLoginAt), "PPp") : "Never logged in"}
                      >
                        {(lastLogin => {
                          if (!lastLogin) {
                            return "Never";
                          }
                          try {
                            const date = new Date(lastLogin);
                            return formatDistanceToNow(date, {
                              addSuffix: true
                            });
                          } catch (error) {
                            return "Never";
                          }
                        })(user.lastLoginAt)}
                      </span>
                    </TableCell>
                    <TableCell>{format(new Date(user.createdAt), "PP")}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {canImpersonateUsers && !user.isFirstAdmin && !isSelf && (
                          <>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setImpersonateTarget(user);
                                      setIsImpersonateOpen(true);
                                    }}
                                    className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                                    disabled={processingUserId === user.id}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Impersonate User</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </>
                        )}
                        {canManagePermissions && !user.isFirstAdmin && (
                          <>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="outline" onClick={() => onPermissions(user)}>
                                    <Shield className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Manage Permissions</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </>
                        )}
                        {canEditUser && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button size="sm" variant="outline" onClick={() => onEdit(user)}>
                                  <SquarePen className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{user.isFirstAdmin ? "Change Password" : "Edit User"}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                        {canDeleteUser && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant={user.isActive ? "destructive" : "default"}
                                  onClick={() => setStatusChangeUser(user)}
                                  disabled={processingUserId === user.id}
                                >
                                  {user.isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>
                                  {user.isActive ? "Deactivate" : "Activate"}
                                  {" User"}
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                        {(user.isFirstAdmin || (isTargetAdmin && !isCurrentAdmin)) && (
                          <Badge variant="outline" className="text-xs">
                            Protected
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <AlertDialog
          open={!!statusChangeUser}
          onOpenChange={open => {
            if (!open) {
              setStatusChangeUser(null);
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{statusChangeUser?.isActive ? "Deactivate" : "Activate"} User?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to {statusChangeUser?.isActive ? "deactivate" : "activate"}{" "}
                <span className="font-semibold text-foreground">{statusChangeUser?.name}</span>?{" "}
                {statusChangeUser?.isActive
                  ? "They will lose access immediately and won't be able to log in until reactivated."
                  : "They will regain access and be able to log in immediately."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={processingUserId === statusChangeUser?.id}
                onClick={() => setStatusChangeUser(null)}
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                className={
                  statusChangeUser?.isActive
                    ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }
                disabled={processingUserId === statusChangeUser?.id}
                onClick={async event => {
                  event.preventDefault();
                  setStatusChangeUser(null);
                  await toggleUserStatus(statusChangeUser.id, statusChangeUser.isActive);
                }}
              >
                {processingUserId === statusChangeUser?.id
                  ? statusChangeUser?.isActive
                    ? "Deactivating..."
                    : "Activating..."
                  : statusChangeUser?.isActive
                    ? "Deactivate"
                    : "Activate"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Drawer
          open={isImpersonateOpen}
          onOpenChange={setIsImpersonateOpen}
          title="Impersonate User"
          description="You are about to view the system as this user"
          maxWidth="md"
        >
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="shrink-0 w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                  <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h4 className="font-bold text-emerald-900 dark:text-emerald-100">Impersonation Mode</h4>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300 opacity-90 leading-relaxed">
                    Switch to this user's view to verify their permissions and dashboard experience.
                  </p>
                </div>
              </div>
              <div className="relative group mx-auto w-full max-w-[320px]">
                <div className="absolute -inset-0.5 bg-linear-to-r from-emerald-500 to-teal-500 rounded-2xl blur-sm opacity-20 transition duration-500 group-hover:opacity-40" />
                <div className="relative p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-emerald-100 dark:border-emerald-900/50 shadow-xs flex flex-col items-center text-center">
                  <div className="w-20 h-20 rounded-full bg-linear-to-br from-emerald-100 to-teal-100 dark:from-emerald-900/40 dark:to-teal-900/40 border-4 border-white dark:border-zinc-800 shadow-md flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-105">
                    <span className="text-2xl font-bold bg-linear-to-br from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                      {impersonateTarget?.name?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{impersonateTarget?.name}</h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-5">{impersonateTarget?.email}</p>
                  <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-linear-to-r from-emerald-50/50 to-teal-50/50 dark:from-emerald-900/20 dark:to-teal-900/20 border border-emerald-200/50 dark:border-emerald-800/30">
                    <div className={cn("h-1.5 w-1.5 rounded-full", getRoleColor(impersonateTarget?.role))} />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-800 dark:text-emerald-300">
                      {impersonateTarget?.role}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-amber-500/5 dark:bg-amber-500/3 border border-amber-500/20 space-y-3">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                  <TriangleAlert className="h-4 w-4" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Security Protocol</span>
                </div>
                <ul className="grid grid-cols-1 gap-2.5 text-xs text-amber-800/80 dark:text-amber-300/80">
                  <li className="flex items-center gap-3">
                    <div className="h-1 w-1 rounded-full bg-amber-500/60" />
                    <span>Session expires automatically in 2 hours</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <div className="h-1 w-1 rounded-full bg-amber-500/60" />
                    <span>All actions are audited for compliance</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <div className="h-1 w-1 rounded-full bg-amber-500/60" />
                    <span>Exit anytime via the top settings bar</span>
                  </li>
                </ul>
              </div>
            </div>
            <div className="sticky bottom-0 flex gap-4 px-6 py-5 bg-background border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsImpersonateOpen(false);
                  setImpersonateTarget(null);
                }}
                className="flex-1 h-11 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                disabled={processingUserId === impersonateTarget?.id}
              >
                Cancel
              </Button>
              <Button
                onClick={handleImpersonate}
                disabled={processingUserId === impersonateTarget?.id}
                className="flex-1 h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20 font-semibold"
              >
                {processingUserId === impersonateTarget?.id ? "Starting..." : "Start Impersonation"}
              </Button>
            </div>
          </div>
        </Drawer>
      </>
    );
  }
}
const PERMISSION_LABELS = {
  [PERMISSIONS.DASHBOARD]: "Dashboard",
  [PERMISSIONS.B2C_PURCHASE]: "Purchases",
  [PERMISSIONS.B2C_SALE]: "Sales",
  [PERMISSIONS.EXPENSES]: "Expenses",
  [PERMISSIONS.VENDORS]: "Vendors",
  [PERMISSIONS.CUSTOMERS]: "Customers",
  [PERMISSIONS.VEHICLES]: "Vehicles",
  [PERMISSIONS.EMPLOYEES]: "Employees",
  [PERMISSIONS.CHART_OF_ACCOUNTS]: "Charts of Accounts",
  [PERMISSIONS.LEDGER]: "Ledger",
  [PERMISSIONS.CASH_BANK_LEDGER]: "Cash & Bank Ledger",
  [PERMISSIONS.TRIAL_BALANCE]: "Trial Balance",
  [PERMISSIONS.PROFIT]: "Profit & Loss",
  [PERMISSIONS.ACTIVITY_LOG]: "Activity Logs",
  [PERMISSIONS.SETTINGS]: "Settings",
  [PERMISSIONS.SETTINGS_USERS]: "Users",
  [PERMISSIONS.SETTINGS_COMPANY]: "Company",
  [PERMISSIONS.SETTINGS_SYSTEM]: "System",
  [PERMISSIONS.SETTINGS_BANKS]: "Banks"
};
const HIDDEN_PERMISSIONS = [PERMISSIONS.ACTIVITY_LOG, PERMISSIONS.SETTINGS];
function PermissionsDialog({
  open,
  onOpenChange,
  user
}: {
  open?: boolean;
  onOpenChange?: (...args: any[]) => any;
  user?: any;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [permissions, setPermissions] = useState([]);
  const [showSettingsPermissions, setShowSettingsPermissions] = useState(true);
  useEffect(() => {
    if (user && open) {
      fetchPermissions();
    }
  }, [user, open]);
  const fetchPermissions = async () => {
    try {
      const response = await fetch(`/api/permissions?userId=${user.id}`);
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to load permissions"));
      }
      const data = await response.json();
      setPermissions(data);
    } catch (error) {
      console.error("Permission fetch error:", error);
      toast.error(getErrorMessage(error, "Failed to load permissions"));
    }
  };
  const updatePermission = (resource, action, value) => {
    setPermissions(previous =>
      previous.map(permission =>
        permission.resource === resource
          ? {
              ...permission,
              [action]: value
            }
          : permission
      )
    );
  };
  const savePermissions = async () => {
    setIsSaving(true);
    try {
      const payload = permissions.filter(permission => !HIDDEN_PERMISSIONS.includes(permission.resource));
      const response = await fetch("/api/permissions", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: user.id,
          permissions: payload
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to save permissions"));
      }
      toast.success("Permissions updated successfully");
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save permissions"));
    } finally {
      setIsSaving(false);
    }
  };
  const visiblePermissions = permissions.filter(permission => !HIDDEN_PERMISSIONS.includes(permission.resource));
  const settingsPermissions = visiblePermissions.filter(permission =>
    SETTINGS_PERMISSION_LIST.includes(permission.resource)
  );
  const generalPermissions = visiblePermissions.filter(
    permission => !SETTINGS_PERMISSION_LIST.includes(permission.resource)
  );
  const enabledSettingsCount = settingsPermissions.filter(
    permission =>
      permission.canView || permission.canCreate || permission.canEdit || permission.canDelete || permission.canExport
  ).length;
  const renderPermissionRow = (permission, isSettings = false) => (
    <tr key={permission.resource} className="border-t">
      <td className="p-3 font-medium">
        <div className={isSettings ? "pl-6" : undefined}>{PERMISSION_LABELS[permission.resource]}</div>
      </td>
      <td className="p-3 text-center">
        <Checkbox
          checked={permission.canView}
          onCheckedChange={checked => updatePermission(permission.resource, "canView", !!checked)}
        />
      </td>
      <td className="p-3 text-center">
        <Checkbox
          checked={permission.canCreate}
          onCheckedChange={checked => updatePermission(permission.resource, "canCreate", !!checked)}
        />
      </td>
      <td className="p-3 text-center">
        <Checkbox
          checked={permission.canEdit}
          onCheckedChange={checked => updatePermission(permission.resource, "canEdit", !!checked)}
        />
      </td>
      <td className="p-3 text-center">
        <Checkbox
          checked={permission.canDelete}
          onCheckedChange={checked => updatePermission(permission.resource, "canDelete", !!checked)}
        />
      </td>
      <td className="p-3 text-center">
        <Checkbox
          checked={permission.canExport}
          onCheckedChange={checked => updatePermission(permission.resource, "canExport", !!checked)}
        />
      </td>
      <td className="p-3 text-center">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            const resource = permission.resource;
            setPermissions(previous =>
              previous.map(item => {
                if (item.resource === resource) {
                  const allChecked = item.canView && item.canCreate && item.canEdit && item.canDelete && item.canExport;
                  return {
                    ...item,
                    canView: !allChecked,
                    canCreate: !allChecked,
                    canEdit: !allChecked,
                    canDelete: !allChecked,
                    canExport: !allChecked
                  };
                }
                return item;
              })
            );
            return;
          }}
          className="h-8 w-8 p-0"
        >
          <SquareCheckBig className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={`Permissions - ${user?.name}`}
      description="Configure what this user can access and do"
      maxWidth="xl"
    >
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="flex justify-end mb-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const allEnabled = permissions.every(
                  permission =>
                    permission.canView &&
                    permission.canCreate &&
                    permission.canEdit &&
                    permission.canDelete &&
                    permission.canExport
                );
                setPermissions(previous =>
                  previous.map(permission => ({
                    ...permission,
                    canView: !allEnabled,
                    canCreate: !allEnabled,
                    canEdit: !allEnabled,
                    canDelete: !allEnabled,
                    canExport: !allEnabled
                  }))
                );
              }}
            >
              <SquareCheckBig className="h-4 w-4 mr-2" />
              Toggle All
            </Button>
          </div>
          <div className="rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium">Resource</th>
                  <th className="text-center p-3 font-medium">View</th>
                  <th className="text-center p-3 font-medium">Create</th>
                  <th className="text-center p-3 font-medium">Edit</th>
                  <th className="text-center p-3 font-medium">Delete</th>
                  <th className="text-center p-3 font-medium">Export</th>
                  <th className="text-center p-3 font-medium">All</th>
                </tr>
              </thead>
              <tbody>
                {generalPermissions.map(permission => renderPermissionRow(permission))}
                {settingsPermissions.length > 0 && (
                  <>
                    <tr className="border-t bg-muted/20">
                      <td className="p-3 font-medium">
                        <button
                          type="button"
                          onClick={() => setShowSettingsPermissions(show => !show)}
                          className="flex items-center gap-2 text-left"
                        >
                          {showSettingsPermissions ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                          <Settings2 className="h-4 w-4 text-muted-foreground" />
                          <span>Settings</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            {enabledSettingsCount}/{settingsPermissions.length} enabled
                          </span>
                        </button>
                      </td>
                      <td colSpan={6} className="p-3 text-sm text-muted-foreground">
                        Expand to manage access for Users, Company, System, and Banks.
                      </td>
                    </tr>
                    {showSettingsPermissions &&
                      settingsPermissions.map(permission => renderPermissionRow(permission, true))}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="sticky bottom-0 flex gap-3 px-6 py-4 bg-background border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={savePermissions}
            disabled={isSaving}
            className="flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
          >
            {isSaving ? "Saving..." : "Save Permissions"}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
function SetupStep({ number, title, children }: { number?: number | string; title?: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card/60 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
          {number}
        </div>
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}
function InlineCode({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <code className={cn("break-all rounded-md border bg-muted px-2 py-1 font-mono text-xs text-foreground", className)}>
      {children}
    </code>
  );
}
function ExternalLinkText({ href, children }: { href?: string; children?: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
    >
      {children}
      <ExternalLink className="h-4 w-4" />
    </Link>
  );
}
function GoogleDriveSetupGuide({ redirectUri }: { redirectUri?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
        aria-label="How to set up Google Drive"
        title="How to set up Google Drive"
        onClick={() => setOpen(true)}
      >
        <CircleQuestionMark className="h-4 w-4" />
      </Button>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title="How To Set Up Google Drive"
        description="These steps match the current Google Auth Platform and Drive API flow, plus this app's exact Google Drive callback setup."
        maxWidth="lg"
      >
        <div className="space-y-6 py-4">
          <section className="space-y-3 rounded-xl border bg-blue-50/60 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
            <h3 className="text-sm font-semibold text-foreground">Values for this app</h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                {"OAuth client type: "}
                <InlineCode>Web application</InlineCode>
              </p>
              <p>
                Authorized redirect URI:<InlineCode className="ml-2">{redirectUri}</InlineCode>
              </p>
              <p>
                OAuth scope used by this integration:<InlineCode className="ml-2">{DRIVE_SCOPE}</InlineCode>
              </p>
              <p>
                Backup Folder ID is optional. If you leave it blank, this app creates a dedicated backup folder in Drive
                on the first upload.
              </p>
            </div>
          </section>
          <SetupStep number="1" title="Create or select a Google Cloud project">
            <p>Open Google Cloud Console and choose the project that should own this Drive connection.</p>
            <p>
              If you need a new one, create a project first, then keep that project selected for the remaining steps.
            </p>
            <ExternalLinkText href="https://console.cloud.google.com/projectcreate">
              Open project creation
            </ExternalLinkText>
          </SetupStep>
          <SetupStep number="2" title="Enable the Google Drive API">
            <p>
              In Google Cloud Console, go to <InlineCode>{"APIs & Services > Library"}</InlineCode>.
            </p>
            <p>
              {"Search for "}
              <InlineCode>Google Drive API</InlineCode>
              {", open it, then click "}
              <InlineCode>Enable</InlineCode>.
            </p>
            <ExternalLinkText href="https://console.cloud.google.com/flows/enableapi?apiid=drive.googleapis.com">
              Open Drive API enable page
            </ExternalLinkText>
          </SetupStep>
          <SetupStep number="3" title="Configure Google Auth Platform">
            <p>
              {"Go to "}
              <InlineCode>{"Google Auth platform > Branding"}</InlineCode>. If Google Auth Platform is not configured
              yet, click <InlineCode>Get started</InlineCode>.
            </p>
            <p>
              Enter your app name, select a user support email, choose the audience, add a developer contact email,
              accept the Google API Services User Data Policy, and finish the setup.
            </p>
            <p>
              {"If your audience is "}
              <InlineCode>External</InlineCode>
              {" and the app is still in "}
              <InlineCode>Testing</InlineCode>
              {", add your own Google account under "}
              <InlineCode>{"Audience > Test users"}</InlineCode>.
            </p>
            <p>
              If you are using an external app, open <InlineCode>Data Access</InlineCode>
              {" and add the"} <InlineCode>{DRIVE_SCOPE}</InlineCode>
              {" scope used by this app."}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <ExternalLinkText href="https://console.cloud.google.com/auth/branding">Open Branding</ExternalLinkText>
              <ExternalLinkText href="https://console.cloud.google.com/auth/audience">Open Audience</ExternalLinkText>
              <ExternalLinkText href="https://console.cloud.google.com/auth/scopes">Open Data Access</ExternalLinkText>
            </div>
          </SetupStep>
          <SetupStep number="4" title="Create the OAuth client">
            <p>
              {"Go to "}
              <InlineCode>{"Google Auth platform > Clients"}</InlineCode>
              {", click "}
              <InlineCode>Create client</InlineCode>, and choose <InlineCode>Web application</InlineCode>.
            </p>
            <p>
              Add this exact value under <InlineCode>Authorized redirect URIs</InlineCode>:
            </p>
            <InlineCode className="block w-full px-3 py-2 text-sm">{redirectUri}</InlineCode>
            <p>
              This app uses a server-side OAuth callback, so the redirect URI above is the critical Cloud Console entry
              for this integration.
            </p>
            <p>
              {"After you click "}
              <InlineCode>Create</InlineCode>, copy the Client ID and Client Secret immediately and store them safely.
            </p>
            <ExternalLinkText href="https://console.cloud.google.com/auth/clients">
              Open OAuth clients page
            </ExternalLinkText>
          </SetupStep>
          <SetupStep number="5" title="Finish in this settings page">
            <p>Paste the Client ID and Client Secret into the fields on this page.</p>
            <p>
              If you already have a Drive folder you want to use, enter its Folder ID. Otherwise leave the folder field
              blank.
            </p>
            <p>
              {"Click "}
              <InlineCode>Connect Drive</InlineCode>
              {" and complete the Google consent flow."}
            </p>
          </SetupStep>
          <section className="space-y-2 rounded-xl border bg-amber-50/70 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
            <h3 className="text-sm font-semibold text-foreground">Important notes</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>
                Google documents that Client Secrets for newer OAuth clients are only fully visible when the secret is
                created. Download or store the secret right away.
              </li>
              <li>
                {"If an "}
                <InlineCode>External</InlineCode>
                {" app stays in"} <InlineCode>Testing</InlineCode>, Google limits it to test users and says offline
                refresh tokens can expire after 7 days. That is important for automatic backups.
              </li>
              <li>
                If this integration is only for users inside one Google Workspace organization, Google documents that
                choosing <InlineCode>Internal</InlineCode>
                {" avoids the normal external app verification path. If you use "}
                <InlineCode>External</InlineCode> and later publish to production, Branding details such as your app
                links and authorized domains can become relevant.
              </li>
              <li>
                {"The redirect URI must match exactly. If it does not, Google returns "}
                <InlineCode>redirect_uri_mismatch</InlineCode>.
              </li>
              <li>
                This app requests only <InlineCode>{DRIVE_SCOPE}</InlineCode>, which Google documents as the narrower
                Drive scope for per-file-style access.
              </li>
            </ul>
          </section>
          <div className="flex justify-end pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Drawer>
    </>
  );
}
function HelpSection({ title, children }: { title?: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border bg-card/60 p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}
function RetentionHelp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
        aria-label="Backup retention help"
        title="Backup retention help"
        onClick={() => setOpen(true)}
      >
        <CircleQuestionMark className="h-4 w-4" />
      </Button>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title="Backup Retention Days"
        description="This setting controls how long older Google Drive backups are kept before automatic cleanup removes them."
        maxWidth="md"
      >
        <div className="space-y-4 py-4">
          <HelpSection title="What it means">
            <p>Retention Days is the number of days of backup history you want to keep available in Google Drive.</p>
            <p>Older backups are eligible for deletion once they are older than this number of days.</p>
          </HelpSection>
          <HelpSection title="How it affects your backups">
            <p>
              {"Example: if this value is set to "}
              <strong>7</strong>, backups older than 7 days can be removed during automatic cleanup.
            </p>
            <p>
              New backups are still created normally. This setting only affects how long older backup files remain
              stored.
            </p>
            <p>Cleanup is performed by the automatic backup service after a successful scheduled backup run.</p>
          </HelpSection>
          <section className="space-y-2 rounded-xl border bg-amber-50/70 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
            <h3 className="text-sm font-semibold text-foreground">Recommended note</h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                Set enough days to cover weekends, holidays, and the time you may need to detect a problem and restore
                safely.
              </p>
              <p>
                Lower values save Drive space but reduce your restore history. Higher values keep more restore points
                but use more storage.
              </p>
            </div>
          </section>
        </div>
      </Drawer>
    </>
  );
}
const EMPTY_BANK_FORM = {
  name: "",
  description: "",
  bankAccountTitle: "",
  bankAccountNumber: "",
  bankIban: "",
  bankSwiftCode: "",
  bankPhoneNumber: "",
  bankBranchCode: "",
  bankBranchAddress: ""
};
function displayValue(value) {
  if (value?.trim()) {
    return value;
  } else {
    return "Not provided";
  }
}
function copyableValue(value) {
  return value?.trim() || null;
}
async function copyToClipboard(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "absolute";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}
function DetailField({
  label,
  value,
  multiline = false,
  className
}: {
  label?: string;
  value?: any;
  multiline?: boolean;
  className?: string;
}) {
  const text = displayValue(value);
  return (
    <div className={cn("rounded-lg bg-muted/40 px-3 py-2 transition-colors", className)}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div
        className={`mt-1 text-sm font-medium ${multiline ? "whitespace-pre-wrap" : "wrap-break-word"} ${text === "Not provided" ? "text-muted-foreground" : ""}`}
      >
        {text}
      </div>
    </div>
  );
}
function CopyableDetailField({
  detailKey,
  label,
  value,
  multiline = false,
  isCopied,
  onCopy
}: {
  detailKey?: string;
  label?: string;
  value?: any;
  multiline?: boolean;
  isCopied?: boolean;
  onCopy?: (...args: any[]) => any;
}) {
  const text = displayValue(value);
  const copyText = copyableValue(value);
  return (
    <div className="rounded-lg bg-muted/40 px-3 py-2 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
        <IconActionButton
          label={copyText ? (isCopied ? `${label} copied` : `Copy ${label}`) : `No ${label.toLowerCase()} to copy`}
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-background/80 hover:text-foreground"
          onClick={() => copyText && onCopy(detailKey, label, copyText)}
          disabled={!copyText}
        >
          {isCopied ? (
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </IconActionButton>
      </div>
      <div
        className={cn(
          "mt-1 text-sm font-medium",
          multiline ? "whitespace-pre-wrap" : "wrap-break-word",
          text === "Not provided" && "text-muted-foreground"
        )}
      >
        {text}
      </div>
    </div>
  );
}
function IconActionButton({
  label,
  children,
  disabled = false,
  ...props
}: {
  label?: string;
  children?: React.ReactNode;
  disabled?: boolean;
  [key: string]: any;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <Button type="button" size="icon" aria-label={label} disabled={disabled} {...props}>
            {children}
            <span className="sr-only">{label}</span>
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
function HistoricalBadge() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="cursor-help">
          Historical
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        This bank already has accounting history, so it stays available for past records and reporting even if it is no
        longer used for new transactions.
      </TooltipContent>
    </Tooltip>
  );
}
function BanksSettings({
  canCreate = false,
  canEdit = false,
  canDelete = false
}: {
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const [banks, setBanks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingBankId, setTogglingBankId] = useState(null);
  const [confirmBankId, setConfirmBankId] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [viewingBank, setViewingBank] = useState(null);
  const [editingBank, setEditingBank] = useState(null);
  const [form, setForm] = useState(EMPTY_BANK_FORM);
  const [copiedKey, setCopiedKey] = useState(null);
  const activeBankCount = useMemo(() => banks.filter(bank => bank.isActive).length, [banks]);
  const confirmBank = useMemo(() => banks.find(bank => bank.id === confirmBankId) || null, [banks, confirmBankId]);
  const fetchBanks = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/banks");
      const data = await response.json();
      if (!response.ok) {
        throw Error(data?.error || "Failed to load bank accounts");
      }
      setBanks(Array.isArray(data.items) ? data.items : []);
    } catch (error) {
      toast.error(error.message || "Failed to load bank accounts");
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchBanks();
  }, []);
  const resetForm = () => {
    setEditingBank(null);
    setForm(EMPTY_BANK_FORM);
  };
  const updateField = (field, value) => {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));
  };
  const handleSave = async () => {
    if ((!editingBank && !canCreate) || (editingBank && !canEdit)) {
      toast.error("You do not have permission to save bank accounts");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Bank name is required");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(editingBank ? `/api/banks/${editingBank.id}` : "/api/banks", {
        method: editingBank ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim() || null,
          bankAccountTitle: form.bankAccountTitle.trim() || null,
          bankAccountNumber: form.bankAccountNumber.trim() || null,
          bankIban: form.bankIban.trim() || null,
          bankSwiftCode: form.bankSwiftCode.trim() || null,
          bankPhoneNumber: form.bankPhoneNumber.trim() || null,
          bankBranchCode: form.bankBranchCode.trim() || null,
          bankBranchAddress: form.bankBranchAddress.trim() || null,
          isActive: editingBank?.isActive ?? true
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw Error(data?.error || "Failed to save bank account");
      }
      toast.success(editingBank ? "Bank updated successfully" : "Bank created successfully");
      setIsFormOpen(false);
      resetForm();
      await fetchBanks();
    } catch (error) {
      toast.error(error.message || "Failed to save bank account");
    } finally {
      setIsSaving(false);
    }
  };
  const toggleBank = async bank => {
    if (!canEdit) {
      toast.error("You do not have permission to update bank accounts");
      return;
    }
    setTogglingBankId(bank.id);
    try {
      const response = await fetch(`/api/banks/${bank.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: bank.name,
          description: bank.description,
          bankAccountTitle: bank.bankAccountTitle,
          bankAccountNumber: bank.bankAccountNumber,
          bankIban: bank.bankIban,
          bankSwiftCode: bank.bankSwiftCode,
          bankPhoneNumber: bank.bankPhoneNumber,
          bankBranchCode: bank.bankBranchCode,
          bankBranchAddress: bank.bankBranchAddress,
          isActive: !bank.isActive
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw Error(data?.error || "Failed to update bank availability");
      }
      toast.success(bank.isActive ? "Bank deactivated for new transactions" : "Bank reactivated successfully");
      await fetchBanks();
    } catch (error) {
      toast.error(error.message || "Failed to update bank availability");
    } finally {
      setTogglingBankId(null);
    }
  };
  const confirmToggle = async () => {
    if (confirmBankId) {
      if (!canDelete) {
        toast.error("You do not have permission to remove bank accounts");
        return;
      }
      setIsConfirming(true);
      try {
        const response = await fetch(`/api/banks/${confirmBankId}`, {
          method: "DELETE"
        });
        const data = await response.json();
        if (!response.ok) {
          throw Error(data?.error || "Failed to remove bank account");
        }
        toast.success("Bank removed successfully");
        setConfirmBankId(null);
        await fetchBanks();
      } catch (error) {
        toast.error(error.message || "Failed to remove bank account");
      } finally {
        setIsConfirming(false);
      }
    }
  };
  const handleCopy = async (key, label, value) => {
    try {
      await copyToClipboard(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      window.setTimeout(() => {
        setCopiedKey(current => (current === key ? null : current));
      }, 1600);
    } catch (error) {
      console.error(error);
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };
  const renderBankName = (bank, showStatus = false) =>
    bank === "view"
      ? "border-sky-200/80 text-sky-600 hover:bg-sky-50 hover:text-sky-700 dark:border-sky-900/60 dark:text-sky-400 dark:hover:bg-sky-950/40 dark:hover:text-sky-300"
      : bank === "edit"
        ? "border-amber-200/80 text-amber-600 hover:bg-amber-50 hover:text-amber-700 dark:border-amber-900/60 dark:text-amber-400 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
        : bank === "toggle"
          ? showStatus
            ? "border-rose-200/80 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
            : "border-emerald-200/80 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
          : "bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-700 dark:hover:bg-rose-600";
  return (
    <TooltipProvider>
      <Card className="glass-card w-full">
        <CardHeader className="pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-teal-500/10 p-2 text-teal-600 dark:text-teal-400">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Bank Accounts</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Manage the banks available for transfers, receipts, and payments. These records post directly into
                  your chart of accounts and stay available for historical reporting even if a bank is later
                  deactivated.
                </CardDescription>
              </div>
            </div>
            {canCreate && (
              <IconActionButton
                label="Add bank"
                onClick={() => {
                  if (canCreate) {
                    resetForm();
                    setIsFormOpen(true);
                  }
                }}
                className="bg-linear-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700"
              >
                <Plus className="h-4 w-4" />
              </IconActionButton>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl border border-muted/60 bg-muted px-4 py-3 text-sm">
            <p className="mt-1 text-muted-foreground">
              Active banks are available in bank-based payment selections. Inactive banks stay intact in historical
              ledgers and reports but cannot be used for new postings.
            </p>
          </div>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          ) : banks.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No bank accounts found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {banks.map((bank, index) => {
                const isLastActive = bank.isActive && activeBankCount <= 1;
                const toggleLabel = bank.isActive ? "Deactivate bank" : "Activate bank";
                const disableToggle = bank.isActive && activeBankCount <= 1;
                const statusTone =
                  !!copyableValue(bank.bankAccountTitle) ||
                  !!copyableValue(bank.bankAccountNumber) ||
                  !!copyableValue(bank.bankIban) ||
                  !!copyableValue(bank.bankSwiftCode) ||
                  !!copyableValue(bank.bankPhoneNumber) ||
                  !!copyableValue(bank.bankBranchCode) ||
                  !!copyableValue(bank.bankBranchAddress) ||
                  !!copyableValue(bank.description);
                return (
                  <Card
                    key={bank.id}
                    className="glass-card hover:shadow-xl transition-all duration-300 animate-in"
                    style={{
                      animationDelay: `${index * 50}ms`
                    }}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg truncate">{bank.name}</CardTitle>
                            <Badge variant="outline" className="shrink-0">
                              {bank.code}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Landmark className="h-3.5 w-3.5" />
                            <span className="truncate">{bank.bankAccountTitle || "No account title"}</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                          <Badge
                            variant={bank.isActive ? "secondary" : "outline"}
                            className={
                              bank.isActive
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                                : ""
                            }
                          >
                            {bank.isActive ? "Active" : "Inactive"}
                          </Badge>
                          {bank.hasHistory && <HistoricalBadge />}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            {bank.hasHistory
                              ? `Used in ${bank.referenceCount} accounting record${bank.referenceCount === 1 ? "" : "s"}`
                              : "No accounting history yet"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Eye className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            {statusTone
                              ? "View to see and copy the saved bank details"
                              : "No detailed bank fields have been saved yet"}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <IconActionButton
                          label="View bank"
                          variant="outline"
                          className={cn("transition-colors", renderBankName("view"))}
                          onClick={() => setViewingBank(bank)}
                        >
                          <Eye className="h-4 w-4" />
                        </IconActionButton>
                        {canEdit && (
                          <IconActionButton
                            label="Edit bank"
                            variant="outline"
                            className={cn("transition-colors", renderBankName("edit"))}
                            onClick={() =>
                              (value => {
                                if (canEdit) {
                                  setEditingBank(value);
                                  setForm(
                                    value
                                      ? {
                                          name: value.name || "",
                                          description: value.description || "",
                                          bankAccountTitle: value.bankAccountTitle || "",
                                          bankAccountNumber: value.bankAccountNumber || "",
                                          bankIban: value.bankIban || "",
                                          bankSwiftCode: value.bankSwiftCode || "",
                                          bankPhoneNumber: value.bankPhoneNumber || "",
                                          bankBranchCode: value.bankBranchCode || "",
                                          bankBranchAddress: value.bankBranchAddress || ""
                                        }
                                      : EMPTY_BANK_FORM
                                  );
                                  setIsFormOpen(true);
                                }
                              })(bank)
                            }
                          >
                            <Pencil className="h-4 w-4" />
                          </IconActionButton>
                        )}
                        {canEdit && (
                          <IconActionButton
                            label={toggleLabel}
                            variant="outline"
                            className={cn("transition-colors", renderBankName("toggle", bank.isActive))}
                            onClick={() => toggleBank(bank)}
                            disabled={!!togglingBankId || isLastActive}
                          >
                            {togglingBankId === bank.id ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" />
                            ) : (
                              <Power className="h-4 w-4" />
                            )}
                          </IconActionButton>
                        )}
                        {canDelete && !bank.hasHistory && (
                          <IconActionButton
                            label="Remove bank"
                            variant="outline"
                            className={cn(
                              "border-rose-200/80 text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300",
                              disableToggle && "pointer-events-none opacity-50"
                            )}
                            onClick={() => setConfirmBankId(bank.id)}
                            disabled={disableToggle}
                          >
                            <Trash2 className="h-4 w-4" />
                          </IconActionButton>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      <Drawer
        open={isFormOpen}
        onOpenChange={open => {
          setIsFormOpen(open);
          if (!open) {
            resetForm();
          }
        }}
        title={editingBank ? "Edit Bank" : "Add Bank"}
        description="Maintain the bank master record used across bank-based accounting flows."
        maxWidth="xl"
      >
        <div className="space-y-5 pb-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bank-name">Bank Name</Label>
              <Input
                id="bank-name"
                value={form.name}
                onChange={event => updateField("name", event.target.value)}
                placeholder="Meezan Bank"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-account-title">Account Title</Label>
              <Input
                id="bank-account-title"
                value={form.bankAccountTitle}
                onChange={event => updateField("bankAccountTitle", event.target.value)}
                placeholder="Poultry Trade Pvt. Ltd."
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-account-number">Account Number</Label>
              <Input
                id="bank-account-number"
                value={form.bankAccountNumber}
                onChange={event => updateField("bankAccountNumber", event.target.value)}
                placeholder="0123456789012345"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-iban">IBAN</Label>
              <Input
                id="bank-iban"
                value={form.bankIban}
                onChange={event => updateField("bankIban", event.target.value)}
                placeholder="PK36SCBL0000001123456702"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-swift-code">SWIFT Code</Label>
              <Input
                id="bank-swift-code"
                value={form.bankSwiftCode}
                onChange={event => updateField("bankSwiftCode", event.target.value)}
                placeholder="SCBLPKKX"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-phone-number">Phone Number</Label>
              <Input
                id="bank-phone-number"
                value={form.bankPhoneNumber}
                onChange={event => updateField("bankPhoneNumber", event.target.value)}
                placeholder="+92 21 111 002 002"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-branch-code">Branch Code</Label>
              <Input
                id="bank-branch-code"
                value={form.bankBranchCode}
                onChange={event => updateField("bankBranchCode", event.target.value)}
                placeholder="0345"
                className="h-11"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="bank-branch-address">Branch Address</Label>
              <Textarea
                id="bank-branch-address"
                value={form.bankBranchAddress}
                onChange={event => updateField("bankBranchAddress", event.target.value)}
                placeholder="Branch address"
                className="min-h-24 resize-none"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="bank-description">Internal Notes</Label>
              <Textarea
                id="bank-description"
                value={form.description}
                onChange={event => updateField("description", event.target.value)}
                placeholder="Optional internal note for this bank"
                className="min-h-24 resize-none"
                disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
              />
            </div>
          </div>
          <div className="rounded-lg border border-muted/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            {editingBank ? (
              <p>
                Availability for new transactions is managed from the bank list using the activate or deactivate action.
              </p>
            ) : (
              <p>New bank accounts are created as active and ready for use.</p>
            )}
          </div>
          <div className="sticky bottom-0 flex gap-3 border-t bg-background px-0 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFormOpen(false)}
              className="h-11 flex-1"
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              className="h-11 flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
              disabled={isSaving || (editingBank ? !canEdit : !canCreate)}
            >
              {isSaving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {editingBank ? "Save Changes" : "Create Bank"}
            </Button>
          </div>
        </div>
      </Drawer>
      <Drawer
        open={!!viewingBank}
        onOpenChange={open => !open && setViewingBank(null)}
        title={viewingBank ? `${viewingBank.name} Details` : "Bank Details"}
        description="Review the saved bank information used by accounting and payment flows."
        maxWidth="xl"
      >
        {viewingBank && (
          <div className="space-y-5 pb-6">
            <div className="flex flex-col gap-3 rounded-xl border border-muted/60 bg-muted/20 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{viewingBank.code}</Badge>
                  <Badge
                    variant={viewingBank.isActive ? "secondary" : "outline"}
                    className={
                      viewingBank.isActive
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                        : ""
                    }
                  >
                    {viewingBank.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {viewingBank.hasHistory && <HistoricalBadge />}
                </div>
                <p className="text-sm text-muted-foreground">
                  Copy any single field directly, or share the full bank details on WhatsApp in one formatted message.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => {
                  let details;
                  let entries;
                  let visible;
                  details = [
                    ["Account Title", viewingBank.bankAccountTitle],
                    ["Account Number", viewingBank.bankAccountNumber],
                    ["IBAN", viewingBank.bankIban],
                    ["SWIFT Code", viewingBank.bankSwiftCode],
                    ["Phone Number", viewingBank.bankPhoneNumber],
                    ["Branch Code", viewingBank.bankBranchCode],
                    ["Branch Address", viewingBank.bankBranchAddress]
                  ]
                    .map(([key, value]) => {
                      const copyValue = copyableValue(value);
                      if (copyValue) {
                        return `*${key}:* ${copyValue}`;
                      } else {
                        return null;
                      }
                    })
                    .filter(Boolean);
                  entries = ["*Bank Details*", "", `*Bank Name:* ${viewingBank.name}`, ...details].join("\n");
                  visible = `https://api.whatsapp.com/send?text=${encodeURIComponent(entries)}`;
                  window.open(visible, "_blank", "noopener,noreferrer");
                  return;
                }}
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share on WhatsApp
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <CopyableDetailField
                detailKey="view-account-title"
                label="Account Title"
                value={viewingBank.bankAccountTitle}
                isCopied={copiedKey === "view-account-title"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-account-number"
                label="Account Number"
                value={viewingBank.bankAccountNumber}
                isCopied={copiedKey === "view-account-number"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-iban"
                label="IBAN"
                value={viewingBank.bankIban}
                isCopied={copiedKey === "view-iban"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-swift"
                label="SWIFT Code"
                value={viewingBank.bankSwiftCode}
                isCopied={copiedKey === "view-swift"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-phone"
                label="Phone Number"
                value={viewingBank.bankPhoneNumber}
                isCopied={copiedKey === "view-phone"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-branch-code"
                label="Branch Code"
                value={viewingBank.bankBranchCode}
                isCopied={copiedKey === "view-branch-code"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-branch-address"
                label="Branch Address"
                value={viewingBank.bankBranchAddress}
                multiline
                isCopied={copiedKey === "view-branch-address"}
                onCopy={handleCopy}
              />
              <CopyableDetailField
                detailKey="view-notes"
                label="Internal Notes"
                value={viewingBank.description}
                multiline
                isCopied={copiedKey === "view-notes"}
                onCopy={handleCopy}
              />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <DetailField label="History Links" value={`${viewingBank.referenceCount}`} />
              <DetailField label="Created" value={new Date(viewingBank.createdAt).toLocaleString()} />
              <DetailField label="Last Updated" value={new Date(viewingBank.updatedAt).toLocaleString()} />
            </div>
            <div className="flex justify-end border-t pt-4">
              <Button type="button" onClick={() => setViewingBank(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Drawer>
      <AlertDialog open={!!confirmBankId} onOpenChange={open => !open && !isConfirming && setConfirmBankId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove bank account?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmBank
                ? `This will permanently remove ${confirmBank.name} because it has no accounting history yet.`
                : "This permanently removes an unused bank account definition."}{" "}
              Banks with accounting history cannot be removed permanently and must be deactivated instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isConfirming}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmToggle} disabled={isConfirming}>
              {isConfirming && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (error) {
    return "UTC";
  }
}
function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"
  });
}
function CompanySettingsSkeleton() {
  return (
    <div className="space-y-6">
      {Array.from({
        length: 4
      }).map((_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
      <Skeleton className="h-11 w-32" />
    </div>
  );
}
export default function SettingsClient({
  users,
  currentUser,
  activeTab,
  accessibleTabs,
  googleDriveRedirectUri
}: {
  users?: any[];
  currentUser?: any;
  activeTab?: string;
  accessibleTabs?: any[];
  googleDriveRedirectUri?: any;
}) {
  const router = useRouter();
  const { refreshSettings } = useSettings();
  const accessibleSections = SETTINGS_SECTIONS.filter(section => accessibleTabs.includes(section));
  const canViewUsers = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.users, "canView");
  const canCreateUsers = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.users, "canCreate");
  const canEditUsers = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.users, "canEdit");
  const canDeleteUsers = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.users, "canDelete");
  const isAdmin = currentUser.role === "ADMIN";
  const canViewCompany = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.company, "canView");
  const canEditCompany = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.company, "canEdit");
  const canViewSystem = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.system, "canView");
  const canCreateSystem = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.system, "canCreate");
  const canEditSystem = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.system, "canEdit");
  const canDeleteSystem = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.system, "canDelete");
  const canExportSystem = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.system, "canExport");
  const canViewBanks = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.banks, "canView");
  const canCreateBanks = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.banks, "canCreate");
  const canEditBanks = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.banks, "canEdit");
  const canDeleteBanks = hasPermission(currentUser, SETTINGS_SECTION_PERMISSIONS.banks, "canDelete");
  const [currentTab, setCurrentTab] = useState(activeTab);
  const [isLoadingCompany, setIsLoadingCompany] = useState(canViewCompany);
  const [isLoadingSystem, setIsLoadingSystem] = useState(canViewSystem);
  const [isUserDialogOpen, setIsUserDialogOpen] = useState(false);
  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [companyName, setCompanyName] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [backupTime, setBackupTime] = useState("02:00");
  const [backupTimezone, setBackupTimezone] = useState(null);
  const [hasSavedTimezone, setHasSavedTimezone] = useState(false);
  const [browserTimezone, setBrowserTimezone] = useState("UTC");
  const [retentionDays, setRetentionDays] = useState(3);
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [driveClientId, setDriveClientId] = useState("");
  const [driveClientSecret, setDriveClientSecret] = useState("");
  const [driveFolderId, setDriveFolderId] = useState("");
  const [backups, setBackups] = useState([]);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [isRestoreDialogOpen, setIsRestoreDialogOpen] = useState(false);
  const [restoreLogs, setRestoreLogs] = useState([]);
  const [restoringBackupId, setRestoringBackupId] = useState(null);
  const [isBackupDialogOpen, setIsBackupDialogOpen] = useState(false);
  const [backupLogs, setBackupLogs] = useState([]);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [downloadProgress, setDownloadProgress] = useState({});
  const [selectedBackupIds, setSelectedBackupIds] = useState([]);
  const [downloadingIds, setDownloadingIds] = useState([]);
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [smsNotifications, setSmsNotifications] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState("");
  const [notificationPhone, setNotificationPhone] = useState("");
  const [autoFBRInvoice, setAutoFBRInvoice] = useState(false);
  const [fbrInvoiceThreshold, setFbrInvoiceThreshold] = useState(50000);
  const [showDriveClientId, setShowDriveClientId] = useState(false);
  const [showDriveClientSecret, setShowDriveClientSecret] = useState(false);
  const [schedulerStatus, setSchedulerStatus] = useState(null);
  const fetchSchedulerStatus = async () => {
    if (!canViewSystem) {
      setSchedulerStatus(null);
      return;
    }
    try {
      const response = await fetch("/api/backup/status");
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to load scheduler status"));
      }
      const data = await response.json();
      setSchedulerStatus(data);
    } catch (error) {
      console.error("Failed to fetch scheduler status:", error);
      setSchedulerStatus(null);
    }
  };
  const fetchCompanySettings = async () => {
    if (!canViewCompany) {
      setIsLoadingCompany(false);
      return;
    }
    setIsLoadingCompany(true);
    try {
      const response = await fetch("/api/settings?section=company");
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to load company settings"));
      }
      const data = await response.json();
      setCompanyName(data.companyName || "");
      setCompanyAddress(data.companyAddress || "");
      setCompanyPhone(data.companyPhone || "");
      setCompanyEmail(data.companyEmail || "");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load company settings"));
    } finally {
      setIsLoadingCompany(false);
    }
  };
  const fetchSystemSettings = async () => {
    if (!canViewSystem) {
      setIsLoadingSystem(false);
      setBackups([]);
      setSchedulerStatus(null);
      return;
    }
    setIsLoadingSystem(true);
    try {
      const response = await fetch("/api/settings?section=system");
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to load system settings"));
      }
      const data = await response.json();
      const timezone = getBrowserTimezone();
      setBrowserTimezone(timezone);
      setAutoBackupEnabled(data.autoBackupEnabled ?? true);
      setBackupTime(data.backupTime || "02:00");
      setHasSavedTimezone(!!data.backupTimezone);
      setBackupTimezone(data.backupTimezone || timezone);
      setRetentionDays(data.backupRetentionDays || 3);
      setEmailNotifications(!!data.emailNotifications);
      setSmsNotifications(!!data.smsNotifications);
      setNotificationEmail(data.notificationEmail || "");
      setNotificationPhone(data.notificationPhone || "");
      setAutoFBRInvoice(!!data.autoFBRInvoice);
      setFbrInvoiceThreshold(data.fbrInvoiceThreshold || 50000);
      setIsDriveConnected(!!data.isDriveConnected);
      setDriveFolderId(data.googleDriveFolderId || "");
      setDriveClientId(data.googleDriveClientId || "");
      setDriveClientSecret(data.googleDriveClientSecret || "");
      await Promise.all([fetchBackups(), fetchSchedulerStatus()]);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load system settings"));
      setBackups([]);
      setSchedulerStatus(null);
    } finally {
      setIsLoadingSystem(false);
    }
  };
  useEffect(() => {
    if (accessibleTabs.includes(activeTab)) {
      setCurrentTab(activeTab);
    } else if (accessibleSections.length > 0) {
      setCurrentTab(accessibleSections[0]);
      router.replace(`/settings?tab=${accessibleSections[0]}`, {
        scroll: false
      });
    }
  }, [activeTab, accessibleTabs, router, accessibleSections]);
  useEffect(() => {
    setBrowserTimezone(getBrowserTimezone());
  }, []);
  useEffect(() => {
    let interval;
    if (canViewSystem) {
      fetchSchedulerStatus();
      if (interval) {
        clearInterval(interval);
      }
      if (schedulerStatus?.nextRun) {
        const now = Date.now();
        const msUntilNextRun = new Date(schedulerStatus.nextRun).getTime() - now;
        interval =
          msUntilNextRun > 0 && msUntilNextRun <= 120000
            ? setInterval(fetchSchedulerStatus, 1000)
            : msUntilNextRun > 120000
              ? setInterval(fetchSchedulerStatus, 30000)
              : setInterval(fetchSchedulerStatus, 5000);
      } else {
        interval = setInterval(fetchSchedulerStatus, 30000);
      }
      return () => {
        if (interval) {
          clearInterval(interval);
        }
      };
    }
  }, [canViewSystem, schedulerStatus?.nextRun]);
  useEffect(() => {
    fetchCompanySettings();
  }, [canViewCompany]);
  useEffect(() => {
    fetchSystemSettings();
  }, [canViewSystem]);
  const saveCompanySettings = async () => {
    if (!canEditCompany) {
      toast.error("You do not have permission to update company settings");
      return;
    }
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          section: "company",
          companyName,
          companyAddress,
          companyPhone,
          companyEmail
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to save company information"));
      }
      await refreshSettings();
      toast.success("Company information saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save company information"));
    }
  };
  const saveSystemSettings = async () => {
    if (!canEditSystem) {
      toast.error("You do not have permission to update system settings");
      return;
    }
    try {
      const timezone = backupTimezone || browserTimezone || "UTC";
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          section: "system",
          autoBackupEnabled,
          backupTime,
          backupTimezone: timezone,
          backupRetentionDays: retentionDays,
          googleDriveFolderId: driveFolderId,
          googleDriveClientId: driveClientId,
          googleDriveClientSecret: driveClientSecret,
          emailNotifications,
          smsNotifications,
          notificationEmail,
          notificationPhone,
          autoFBRInvoice,
          fbrInvoiceThreshold
        })
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to save system settings"));
      }
      await refreshSettings();
      setBackupTimezone(timezone);
      setHasSavedTimezone(true);
      toast.success("System settings saved");
      await fetchSchedulerStatus();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save system settings"));
    }
  };
  const fetchBackups = async () => {
    if (!canViewSystem) {
      setBackups([]);
      return;
    }
    setIsLoadingBackups(true);
    try {
      const response = await fetch("/api/backup/list");
      if (!response.ok) {
        setBackups([]);
        return;
      }
      const data = await response.json();
      setBackups(data || []);
    } catch (error) {
      setBackups([]);
    } finally {
      setIsLoadingBackups(false);
    }
  };
  const saveDriveSettings = async () => {
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        section: "system",
        googleDriveFolderId: driveFolderId,
        googleDriveClientId: driveClientId,
        googleDriveClientSecret: driveClientSecret
      })
    });
    if (!response.ok) {
      throw Error(await getErrorMessageFromResponse(response, "Failed to save Google Drive settings"));
    }
  };
  const connectDrive = async () => {
    if (!canEditSystem) {
      toast.error("You do not have permission to update system settings");
      return;
    }
    try {
      await saveDriveSettings();
      const response = await fetch("/api/drive/oauth-url");
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to get OAuth URL"));
      }
      const data = await response.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw Error(data.error || "No url returned");
      }
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to start OAuth flow"));
    }
  };
  const disconnectDrive = async () => {
    if (!canEditSystem) {
      toast.error("You do not have permission to update system settings");
      return;
    }
    try {
      const response = await fetch("/api/drive/disconnect", {
        method: "POST"
      });
      if (!response.ok) {
        throw Error(await getErrorMessageFromResponse(response, "Failed to disconnect Drive"));
      }
      setIsDriveConnected(false);
      toast.success("Drive disconnected");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to disconnect Drive"));
    }
  };
  const canManagePermissions = isAdmin && canEditUsers;
  const canImpersonateUsers = isAdmin && canEditUsers;
  const schedulerTimezone = schedulerStatus?.timezone || backupTimezone || browserTimezone || "UTC";
  const isBrowserTimezone = browserTimezone === schedulerTimezone;
  const handleRestore = backup => {
    if (!canEditSystem) {
      toast.error("You do not have permission to restore backups");
      return;
    }
    setIsRestoreDialogOpen(true);
    setRestoreLogs([]);
    setRestoringBackupId(backup.backupId || backup.uploadId || "uploaded");
    setIsRestoring(true);
    const params = new URLSearchParams();
    if (backup.backupId) {
      params.set("backupId", backup.backupId);
    }
    if (backup.uploadId) {
      params.set("uploadId", backup.uploadId);
    }
    if (backup.filename) {
      params.set("filename", backup.filename);
    }
    const source = new EventSource(`/api/backup/restore?${params.toString()}`);
    source.onmessage = event => {
      try {
        const message = JSON.parse(event.data);
        const line = message.message || JSON.stringify(message);
        setRestoreLogs(logs => [...logs, line]);
        if (message.type === "done" || message.type === "error") {
          window.dispatchEvent(new CustomEvent("refresh-notifications"));
          if (message.type === "done" && message.success) {
            fetchBackups();
          }
          setIsRestoring(false);
          source.close();
        }
      } catch (error) {
        setRestoreLogs(logs => [...logs, event.data]);
      }
    };
    source.onerror = event => {
      setRestoreLogs(logs => [...logs, "Restore connection error"]);
      setIsRestoring(false);
      source.close();
    };
  };
  const handleDeleteBackup = async target => {
    if (!canDeleteSystem) {
      toast.error("You do not have permission to delete backups");
      return;
    }
    setIsDeleting(true);
    try {
      const isBulk = Array.isArray(target);
      const url = isBulk ? `/api/backup/delete?ids=${target.join(",")}` : `/api/backup/delete?id=${target}`;
      const response = await fetch(url, {
        method: "DELETE"
      });
      if (response.ok) {
        toast.success(isBulk ? "Selected backups deleted successfully" : "Backup deleted successfully");
        fetchBackups();
        if (isBulk) {
          setSelectedBackupIds([]);
        }
        window.dispatchEvent(new CustomEvent("refresh-notifications"));
      } else {
        throw Error(await getErrorMessageFromResponse(response, "Failed to delete backup"));
      }
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to delete backup"));
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };
  const handleDownloadBackup = async (backup, fileName) => {
    if (!canExportSystem) {
      toast.error("You do not have permission to download backups");
      return;
    }
    if (!downloadingIds.includes(backup)) {
      setDownloadingIds(ids => [...ids, backup]);
      try {
        const response = await fetch(`/api/backup/download?id=${backup}`);
        if (!response.ok) {
          throw Error(await getErrorMessageFromResponse(response, "Download failed"));
        }
        const contentLength = response.headers.get("Content-Length");
        const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;
        let receivedBytes = 0;
        const reader = response.body?.getReader();
        if (!reader) {
          throw Error("ReadableStream not supported");
        }
        const stream = new ReadableStream({
          async start(controller) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) {
                break;
              }
              receivedBytes += value.length;
              if (totalBytes) {
                const percent = Math.round((receivedBytes / totalBytes) * 100);
                setDownloadProgress(progress => ({
                  ...progress,
                  [backup]: percent
                }));
              }
              controller.enqueue(value);
            }
            controller.close();
          }
        });
        const blob = await new Response(stream).blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        window.URL.revokeObjectURL(url);
        link.remove();
        toast.success(`Download complete: ${fileName}`);
      } catch (error) {
        toast.error(getErrorMessage(error, "Download failed"));
      } finally {
        setDownloadingIds(ids => ids.filter(id => id !== backup));
        setDownloadProgress(progress => {
          const next = {
            ...progress
          };
          delete next[backup];
          return next;
        });
      }
    }
  };
  const handleUploadBackup = async file => {
    if (file) {
      if (!canEditSystem) {
        toast.error("You do not have permission to restore backups");
        return;
      }
      setIsUploading(true);
      setUploadProgress(10);
      try {
        const formData = new FormData();
        formData.append("file", file);
        setUploadProgress(30);
        const response = await fetch("/api/backup/upload", {
          method: "POST",
          body: formData
        });
        setUploadProgress(70);
        if (!response.ok) {
          const data = await response.json();
          throw Error(data.error || "Upload failed");
        }
        const result = await response.json();
        setUploadProgress(100);
        setIsUploadDialogOpen(false);
        handleRestore({
          uploadId: result.uploadId,
          filename: result.filename
        });
      } catch (error) {
        toast.error(error.message);
      } finally {
        setIsUploading(false);
        setUploadProgress(0);
      }
    }
  };
  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Settings</h1>
            <p className="text-muted-foreground mt-1">Manage system settings and configurations</p>
          </div>
        </div>
      </div>
      <Tabs
        value={currentTab}
        onValueChange={value => {
          if (accessibleSections.includes(value as SettingsSection)) {
            setCurrentTab(value);
            router.replace(`/settings?tab=${value}`, {
              scroll: false
            });
          }
        }}
        className="space-y-6"
      >
        <TabsList
          className="grid w-full max-w-4xl"
          style={{
            gridTemplateColumns: `repeat(${Math.max(accessibleSections.length, 1)}, minmax(0, 1fr))`
          }}
        >
          {accessibleSections.map(section => (
            <TabsTrigger key={section} value={section}>
              {SETTINGS_SECTION_LABELS[section]}
            </TabsTrigger>
          ))}
        </TabsList>
        {canViewUsers && (
          <TabsContent value="users">
            <Card className="glass-card">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>User Management</CardTitle>
                    <CardDescription>Manage user accounts and permissions</CardDescription>
                  </div>
                  {canCreateUsers && (
                    <Button
                      onClick={() => {
                        setSelectedUser(null);
                        setIsUserDialogOpen(true);
                      }}
                      className="bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      New User
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {users.length > 0 ? (
                  <UsersTable
                    users={users}
                    onEdit={user => {
                      setSelectedUser(user);
                      setIsUserDialogOpen(true);
                    }}
                    onPermissions={user => {
                      setSelectedUser(user);
                      setIsPermissionsOpen(true);
                    }}
                    canEditUsers={canEditUsers}
                    canDeleteUsers={canDeleteUsers}
                    canManagePermissions={canManagePermissions}
                    canImpersonateUsers={canImpersonateUsers}
                    currentUserId={currentUser.id}
                    currentUserRole={currentUser.role}
                  />
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No users found</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
        {canViewCompany && (
          <TabsContent value="company">
            <Card className="glass-card">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  <CardTitle>Company Information</CardTitle>
                </div>
                <CardDescription>Update your company details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingCompany ? (
                  <CompanySettingsSkeleton />
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Company Name</Label>
                      <Input
                        value={companyName}
                        onChange={event => setCompanyName(event.target.value)}
                        className="h-11"
                        placeholder="Company name"
                        disabled={!canEditCompany}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Address</Label>
                      <Input
                        value={companyAddress}
                        onChange={event => setCompanyAddress(event.target.value)}
                        className="h-11"
                        placeholder="Company address"
                        disabled={!canEditCompany}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input
                        value={companyPhone}
                        onChange={event => setCompanyPhone(event.target.value)}
                        className="h-11"
                        placeholder="+92 300 1234567"
                        disabled={!canEditCompany}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        value={companyEmail}
                        onChange={event => setCompanyEmail(event.target.value)}
                        className="h-11"
                        placeholder="company@example.com"
                        disabled={!canEditCompany}
                      />
                    </div>
                    <Button
                      onClick={saveCompanySettings}
                      className="bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                      disabled={!canEditCompany}
                    >
                      Save Changes
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
        {canViewSystem && (
          <TabsContent value="system">
            {isLoadingSystem ? (
              <div className="space-y-6">
                <Skeleton className="h-50 w-full" />
                <Skeleton className="h-100 w-full" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-6">
                    <Card className="glass-card">
                      <CardHeader className="pb-4">
                        <div className="flex items-center gap-2">
                          <Database className="h-5 w-5 text-emerald-600" />
                          <div>
                            <CardTitle className="text-lg">Backup Settings</CardTitle>
                            <CardDescription>Configure database backup automation</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-muted/30 border border-muted/50">
                          <div className="space-y-0.5">
                            <Label className="text-base font-semibold">Automatic Backups</Label>
                            <p className="text-sm text-muted-foreground">Sync database to Google Drive automatically</p>
                          </div>
                          <Switch
                            checked={autoBackupEnabled}
                            onCheckedChange={setAutoBackupEnabled}
                            disabled={!canEditSystem}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex min-h-7 items-center">
                              <Label>Backup Time (Daily)</Label>
                            </div>
                            <Input
                              type="time"
                              value={backupTime}
                              onChange={event => setBackupTime(event.target.value)}
                              disabled={!canEditSystem}
                            />
                          </div>
                          <div className="space-y-2">
                            <div className="flex min-h-7 items-center gap-1">
                              <Label>Retention (Days)</Label>
                              <RetentionHelp />
                            </div>
                            <Input
                              type="number"
                              min="1"
                              max="30"
                              value={retentionDays}
                              onChange={event => setRetentionDays(parseInt(event.target.value))}
                              disabled={!canEditSystem}
                            />
                          </div>
                        </div>
                        <div className="rounded-lg border border-muted/60 bg-muted/20 px-4 py-3 text-sm">
                          <p className="font-medium">
                            {"Scheduler timezone: "}
                            {schedulerTimezone}
                          </p>
                          <p className="mt-1 text-muted-foreground">
                            The daily backup time is saved in this timezone.
                            {isBrowserTimezone
                              ? ` The status times below are already shown in your current local timezone (${browserTimezone}).`
                              : ` The status times below are shown in your current local timezone (${browserTimezone}).`}
                          </p>
                          {!hasSavedTimezone && (
                            <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                              Save settings once to lock automatic backups to your current local timezone.
                            </p>
                          )}
                        </div>
                        {schedulerStatus && (
                          <div className="pt-2">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                              Scheduler Status
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
                                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase mb-1">
                                  Last Successful Run
                                </p>
                                <p className="text-sm font-medium">
                                  {schedulerStatus.lastRun ? formatDateTime(schedulerStatus.lastRun) : "Never"}
                                </p>
                              </div>
                              <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
                                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase mb-1">
                                  Next Scheduled Run
                                </p>
                                <p className="text-sm font-medium">
                                  {schedulerStatus.nextRun ? formatDateTime(schedulerStatus.nextRun) : "Stopped"}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button
                            className="flex-1 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                            onClick={saveSystemSettings}
                            disabled={!canEditSystem}
                          >
                            Save Settings
                          </Button>
                          {canCreateSystem && (
                            <Button
                              variant="outline"
                              onClick={() =>
                                (() => {
                                  if (!canCreateSystem) {
                                    toast.error("You do not have permission to create backups");
                                    return;
                                  }
                                  setIsBackupDialogOpen(true);
                                  setBackupLogs([]);
                                  setIsBackingUp(true);
                                  const source = new EventSource("/api/backup/trigger/stream");
                                  source.onmessage = event => {
                                    try {
                                      const payload = JSON.parse(event.data);
                                      const line = payload.message || JSON.stringify(payload);
                                      setBackupLogs(logs => [...logs, line]);
                                      if (payload.type === "done") {
                                        window.dispatchEvent(new CustomEvent("refresh-notifications"));
                                        if (payload.success) {
                                          setBackupLogs(logs => [...logs, "Backup finished successfully"]);
                                          fetchBackups();
                                        } else {
                                          setBackupLogs(logs => [
                                            ...logs,
                                            `Backup failed: ${payload.message || payload}`
                                          ]);
                                        }
                                      }
                                      if (payload.type === "done" || payload.type === "error") {
                                        window.dispatchEvent(new CustomEvent("refresh-notifications"));
                                        setIsBackingUp(false);
                                        source.close();
                                      }
                                    } catch (error) {
                                      setBackupLogs(logs => [...logs, event.data]);
                                    }
                                  };
                                  source.onerror = event => {
                                    setBackupLogs(logs => [...logs, "Backup connection error"]);
                                    setIsBackingUp(false);
                                    source.close();
                                  };
                                })()
                              }
                              disabled={isBackingUp}
                            >
                              {isBackingUp ? "Backing up..." : "Backup Now"}
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="space-y-6">
                    <Card className="glass-card">
                      <CardHeader className="pb-4">
                        <div className="flex items-center gap-2">
                          <ExternalLink className="h-5 w-5 text-blue-600" />
                          <div>
                            <CardTitle className="flex items-center gap-1 text-lg">
                              Google Drive
                              <GoogleDriveSetupGuide redirectUri={googleDriveRedirectUri} />
                            </CardTitle>
                            <CardDescription>Cloud storage configuration</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-lg bg-blue-50/50 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/20">
                          <div className="flex gap-3">
                            <div
                              className={`h-3 w-3 rounded-full mt-1.5 ${isDriveConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-red-500"}`}
                            />
                            <div>
                              <p className="font-semibold text-sm">
                                {isDriveConnected ? "Drive Connected" : "Drive Not Connected"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {isDriveConnected
                                  ? "Auto-backups will sync to your cloud folder"
                                  : "Connect to enable automated cloud backups"}
                              </p>
                            </div>
                          </div>
                          {!isDriveConnected && canEditSystem && (
                            <Button size="sm" onClick={connectDrive} className="w-full sm:w-auto">
                              Connect Drive
                            </Button>
                          )}
                          {isDriveConnected && canEditSystem && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={disconnectDrive}
                              className="w-full sm:w-auto"
                            >
                              Disconnect
                            </Button>
                          )}
                        </div>
                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <Label>Client ID</Label>
                            <div className="relative">
                              <Input
                                type={showDriveClientId ? "text" : "password"}
                                value={driveClientId}
                                onChange={event => setDriveClientId(event.target.value)}
                                placeholder="Paste Client ID..."
                                className="pr-10"
                                disabled={!canEditSystem}
                              />
                              <button
                                type="button"
                                onClick={() => setShowDriveClientId(!showDriveClientId)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center justify-center h-8 w-8"
                                disabled={!canEditSystem}
                              >
                                {showDriveClientId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label>Client Secret</Label>
                            <div className="relative">
                              <Input
                                type={showDriveClientSecret ? "text" : "password"}
                                value={driveClientSecret}
                                onChange={event => setDriveClientSecret(event.target.value)}
                                placeholder="Paste Client Secret..."
                                className="pr-10"
                                disabled={!canEditSystem}
                              />
                              <button
                                type="button"
                                onClick={() => setShowDriveClientSecret(!showDriveClientSecret)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center justify-center h-8 w-8"
                                disabled={!canEditSystem}
                              >
                                {showDriveClientSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label>Backup Folder ID</Label>
                            <Input
                              value={driveFolderId}
                              onChange={event => setDriveFolderId(event.target.value)}
                              placeholder="Folder ID from Drive URL..."
                              disabled={!canEditSystem}
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
                <Card className="mt-6 overflow-hidden glass-card">
                  <div className="p-4 border-b bg-muted/20">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <History className="h-4 w-4 text-muted-foreground" />
                        <p className="font-medium text-sm sm:text-base">Recent Backups</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedBackupIds.length > 0 && canDeleteSystem && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleteTarget("bulk")}
                            className="h-8 text-xs sm:text-sm"
                          >
                            <Trash2 className="h-4 w-4 mr-1.5" />
                            Delete ({selectedBackupIds.length})
                          </Button>
                        )}
                        {canEditSystem && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setIsUploadDialogOpen(true)}
                            className="h-8 text-xs sm:text-sm"
                          >
                            <FileUp className="h-4 w-4 mr-1.5" />
                            Manual Restore
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10 pl-4">
                            <Checkbox
                              checked={backups.length > 0 && selectedBackupIds.length === backups.length}
                              onCheckedChange={() => {
                                if (canDeleteSystem) {
                                  if (selectedBackupIds.length === backups.length) {
                                    setSelectedBackupIds([]);
                                  } else {
                                    setSelectedBackupIds(backups.map(backup => backup.id));
                                  }
                                }
                              }}
                              disabled={!canDeleteSystem || backups.length === 0}
                            />
                          </TableHead>
                          <TableHead className="min-w-37.5">Filename</TableHead>
                          <TableHead className="min-w-25">Status</TableHead>
                          <TableHead className="min-w-35">Date</TableHead>
                          <TableHead className="text-right pr-4">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isLoadingBackups ? (
                          <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center">
                              <div className="flex justify-center">
                                <div className="h-6 w-6 border-b-2 border-emerald-600 rounded-full animate-spin" />
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : backups.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center text-muted-foreground text-sm">
                              No backups found
                            </TableCell>
                          </TableRow>
                        ) : (
                          backups.map(backup => (
                            <TableRow
                              key={backup.id}
                              className={selectedBackupIds.includes(backup.id) ? "bg-muted/50" : ""}
                            >
                              <TableCell className="pl-4">
                                <Checkbox
                                  checked={selectedBackupIds.includes(backup.id)}
                                  onCheckedChange={() => {
                                    const backupId = backup.id;
                                    if (canDeleteSystem) {
                                      setSelectedBackupIds(ids =>
                                        ids.includes(backupId) ? ids.filter(id => id !== backupId) : [...ids, backupId]
                                      );
                                    }
                                    return;
                                  }}
                                  disabled={!canDeleteSystem}
                                />
                              </TableCell>
                              <TableCell className="font-medium max-w-50 truncate text-sm">{backup.filename}</TableCell>
                              <TableCell>
                                {backup.status === "restored" ? (
                                  <Badge
                                    variant="secondary"
                                    className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                                  >
                                    Restored
                                  </Badge>
                                ) : backup.status === "failed" ? (
                                  <Badge variant="destructive">Failed</Badge>
                                ) : (
                                  <Badge variant="outline">{backup.status || "uploaded"}</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-xs">
                                {new Date(backup.createdAt).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-right pr-4">
                                <div className="flex justify-end gap-1">
                                  {backup.id && canExportSystem && (
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                            onClick={() => handleDownloadBackup(backup.id, backup.filename)}
                                            disabled={downloadingIds.includes(backup.id)}
                                          >
                                            {downloadingIds.includes(backup.id) ? (
                                              <div className="relative h-4 w-4">
                                                <div className="absolute inset-0 border-2 border-blue-600/30 rounded-full" />
                                                <div
                                                  className="absolute inset-0 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"
                                                  style={{
                                                    borderTopColor: "transparent"
                                                  }}
                                                />
                                                {downloadProgress[backup.id] > 0 && (
                                                  <div className="absolute -top-1 -right-1 bg-blue-600 text-[8px] text-white rounded-full h-3 w-3 flex items-center justify-center font-bold">
                                                    !
                                                  </div>
                                                )}
                                              </div>
                                            ) : (
                                              <Download className="h-4 w-4" />
                                            )}
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          <p>
                                            {downloadingIds.includes(backup.id)
                                              ? `Downloading... ${downloadProgress[backup.id] || 0}%`
                                              : "Download Backup"}
                                          </p>
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  )}
                                  {(backup.webViewLink || backup.driveFileId) && (
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                            asChild
                                          >
                                            <a
                                              href={
                                                backup.webViewLink ||
                                                `https://drive.google.com/file/d/${backup.driveFileId}/view`
                                              }
                                              target="_blank"
                                              rel="noopener noreferrer"
                                            >
                                              <ExternalLink className="h-4 w-4" />
                                            </a>
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          <p>View in Google Drive</p>
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  )}
                                  {canEditSystem && (
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-950/30"
                                            onClick={() =>
                                              handleRestore({
                                                backupId: backup.id
                                              })
                                            }
                                            disabled={isRestoring}
                                          >
                                            <RotateCcw className="h-4 w-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          <p>Restore database</p>
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  )}
                                  {canDeleteSystem && (
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                            onClick={() => setDeleteTarget(backup.id)}
                                            disabled={isDeleting}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          <p>Delete backup</p>
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </Card>
              </>
            )}
          </TabsContent>
        )}
        {canViewBanks && (
          <TabsContent value="banks">
            <BanksSettings canCreate={canCreateBanks} canEdit={canEditBanks} canDelete={canDeleteBanks} />
          </TabsContent>
        )}
      </Tabs>
      {(canCreateUsers || canEditUsers) && (
        <UserFormDialog
          open={isUserDialogOpen}
          onOpenChange={setIsUserDialogOpen}
          user={selectedUser}
          canAssignAdminRole={isAdmin}
          currentUserId={currentUser.id}
        />
      )}
      {canManagePermissions && (
        <PermissionsDialog open={isPermissionsOpen} onOpenChange={setIsPermissionsOpen} user={selectedUser} />
      )}
      {canViewSystem && (
        <>
          {isRestoreDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="w-full max-w-2xl p-4 bg-white dark:bg-slate-900 rounded shadow">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-lg font-medium">Restore Progress</h3>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => {
                        setIsRestoreDialogOpen(false);
                        setRestoringBackupId(null);
                        setRestoreLogs([]);
                      }}
                      variant="ghost"
                    >
                      Close
                    </Button>
                  </div>
                </div>
                <div className="h-64 overflow-auto rounded border p-2 bg-black/5 dark:bg-white/5">
                  {restoreLogs.length === 0 && <p className="text-sm text-muted-foreground">Waiting for logs...</p>}
                  {restoreLogs.map((log, index) => (
                    <pre key={index} className="text-xs whitespace-pre-wrap">
                      {log}
                    </pre>
                  ))}
                </div>
              </div>
            </div>
          )}
          {isBackupDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="w-full max-w-2xl p-4 bg-white dark:bg-slate-900 rounded shadow">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-lg font-medium">Backup Progress</h3>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => {
                        setIsBackupDialogOpen(false);
                        setBackupLogs([]);
                      }}
                      variant="ghost"
                    >
                      Close
                    </Button>
                  </div>
                </div>
                <div className="h-64 overflow-auto rounded border p-2 bg-black/5 dark:bg-white/5 font-mono">
                  {backupLogs.length === 0 && <p className="text-sm text-muted-foreground">Waiting for logs...</p>}
                  {backupLogs.map((log, index) => (
                    <pre key={index} className="text-xs whitespace-pre-wrap">
                      {log}
                    </pre>
                  ))}
                </div>
              </div>
            </div>
          )}
          <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  {deleteTarget === "bulk"
                    ? `This will permanently delete ${selectedBackupIds.length} selected backup(s) from Google Drive and our database.`
                    : "This will permanently delete the backup file from Google Drive and our database."}{" "}
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={event => {
                    event.preventDefault();
                    if (deleteTarget === "bulk") {
                      handleDeleteBackup(selectedBackupIds);
                    } else if (deleteTarget) {
                      handleDeleteBackup(deleteTarget);
                    }
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Delete Permanently"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Manual Restore</DialogTitle>
                <DialogDescription>
                  {"Upload a "}
                  <code>.dump</code>
                  {" file to restore the database."}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div
                  className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors ${isUploading ? "bg-muted border-muted-foreground/30" : "hover:bg-muted/50 border-muted-foreground/20 cursor-pointer"}`}
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => {
                    event.preventDefault();
                    if (isUploading) {
                      return;
                    }
                    const file = event.dataTransfer.files[0];
                    if (file) {
                      handleUploadBackup(file);
                    }
                  }}
                  onClick={() => {
                    if (!isUploading) {
                      document.getElementById("backup-file-input")?.click();
                    }
                  }}
                >
                  <input
                    id="backup-file-input"
                    type="file"
                    accept=".dump"
                    className="hidden"
                    onChange={event => {
                      const file = event.target.files?.[0];
                      if (file) {
                        handleUploadBackup(file);
                      }
                    }}
                  />
                  <FileUp className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                  <p className="text-sm font-medium">
                    {isUploading ? "Uploading..." : "Click or drag & drop to upload"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Only .dump files allowed</p>
                </div>
                {isUploading && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span>Uploading...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} className="h-2" />
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
