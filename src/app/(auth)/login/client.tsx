import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, EyeOff, Eye } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import Image from "@/components/image";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/lib/navigation";
const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters")
});
export default function LoginClient() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [companyName, setCompanyName] = useState("Poultry ERP");
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const [settingsResponse, adminCheckResponse] = await Promise.all([
          fetch("/api/settings/public"),
          fetch("/api/auth/check-first-admin")
        ]);
        if (settingsResponse.ok) {
          const data = await settingsResponse.json();
          setCompanyName(data.companyName || "Poultry ERP");
        }
        if (adminCheckResponse.ok && !(await adminCheckResponse.json()).hasAdmin) {
          router.replace("/signup");
          return;
        }
      } catch (error) {
        console.error("Initialization error:", error);
      } finally {
        setIsInitializing(false);
      }
    })();
  }, [router]);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema)
  });
  const onSubmit = async values => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(values)
      });
      if (!response.ok) {
        let errorBody;
        try {
          errorBody = await response.json();
        } catch {
          errorBody = {
            error: "Login failed"
          };
        }
        toast.error(errorBody.error);
        return;
      }
      const data = await response.json();
      toast.success("Login successful");
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsLoading(false);
    }
  };
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  } else {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-linear-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-slate-950 dark:via-emerald-950/20 dark:to-slate-950" />
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
        <Card className="w-full max-w-md relative glass-card animate-in p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-20 h-20 flex items-center justify-center bg-transparent">
              <Image
                src="/icon_pwa_192x192.png"
                alt="App Icon"
                width={50}
                height={50}
                className="object-contain rounded-md"
                priority
              />
            </div>
            <h1 className="text-3xl font-bold bg-linear-to-r from-emerald-600 to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent">
              {companyName}
            </h1>
            <p className="text-muted-foreground">Welcome back! Please sign in to continue</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@poultry.com"
                className="h-11 transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20"
                {...register("email")}
                disabled={isLoading}
              />
              {errors.email && <p className="text-sm text-destructive animate-in">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium">
                  Password
                </Label>
                <div className="flex items-center justify-between">
                  <div />
                  <Link href="/forgot-password" className="text-sm text-foreground/70 hover:underline">
                    Forgot password?
                  </Link>
                </div>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="h-11 transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20"
                  {...register("password")}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(visible => !visible)}
                  className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && <p className="text-sm text-destructive animate-in">{errors.password.message}</p>}
            </div>
            <Button
              type="submit"
              className="w-full h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-500/20 transition-all duration-200 hover:shadow-xl hover:shadow-emerald-500/30"
              disabled={isLoading}
            >
              {isLoading && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Sign In
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">Pakistan's #1 Poultry Management System</p>
        </Card>
      </div>
    );
  }
}
