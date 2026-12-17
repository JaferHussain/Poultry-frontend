import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getErrorMessageFromResponse, getErrorMessage } from "@/lib/api-error";
import { useRouter } from "@/lib/navigation";
const signupSchema = z
  .object({
    companyName: z.string().min(1, "Company name is required"),
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email"),
    phone: z.string().optional(),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(6, "Confirm password")
  })
  .refine(values => values.password === values.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"]
  });
export default function SignupClient() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [companyName, setCompanyName] = useState("Poultry ERP");
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors }
  } = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      companyName: "Poultry ERP"
    }
  });
  useEffect(() => {
    checkSystemStatus();
  }, []);
  const checkSystemStatus = async () => {
    try {
      const [settingsResponse, signupResponse] = await Promise.all([
        fetch("/api/settings/public"),
        fetch("/api/signup")
      ]);
      if (settingsResponse.ok) {
        const name = (await settingsResponse.json()).companyName || "Poultry ERP";
        setCompanyName(name);
        setValue("companyName", name);
      }
      if (!signupResponse.ok) {
        toast.error(await getErrorMessageFromResponse(signupResponse, "Failed to check system status"));
        setIsChecking(false);
        return;
      }
      if ((await signupResponse.json()).hasFirstAdmin) {
        router.replace("/login");
        return;
      }
      setIsChecking(false);
    } catch (error) {
      console.error("Error checking first admin:", error);
      toast.error(getErrorMessage(error, "Failed to check system status"));
      setIsChecking(false);
    }
  };
  const onSubmit = async values => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(values)
      });
      if (!response.ok) {
        toast.error(await getErrorMessageFromResponse(response, "Failed to create account"));
        return;
      }
      toast.success("Account created successfully! Please login.");
      router.push("/login");
    } catch (error) {
      console.error("Signup error:", error);
      toast.error(getErrorMessage(error, "Failed to create account"));
    } finally {
      setIsLoading(false);
    }
  };
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  } else {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-linear-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold text-center bg-linear-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              Create First Admin Account
            </CardTitle>
            <CardDescription className="text-center">
              Setup your system by creating the first admin account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label>Company Name *</Label>
                <Input {...register("companyName")} className="h-11" placeholder="Your Company Name" />
                {errors.companyName && <p className="text-sm text-red-500">{errors.companyName.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Full Name *</Label>
                <Input {...register("name")} className="h-11" placeholder="John Doe" />
                {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input {...register("email")} type="email" className="h-11" placeholder="admin@example.com" />
                {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input {...register("phone")} className="h-11" placeholder="+92 300 1234567" />
              </div>
              <div className="space-y-2">
                <Label>Password *</Label>
                <Input {...register("password")} type="password" className="h-11" placeholder="••••••••" />
                {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Confirm Password *</Label>
                <Input {...register("confirmPassword")} type="password" className="h-11" placeholder="••••••••" />
                {errors.confirmPassword && <p className="text-sm text-red-500">{errors.confirmPassword.message}</p>}
              </div>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
              >
                {isLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Create Admin Account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }
}
