import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import Image from "@/components/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/lib/navigation";
const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email")
});
export default function ForgotPasswordClient() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [companyName, setCompanyName] = useState("Poultry ERP");
  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/settings/public");
        if (response.ok) {
          const data = await response.json();
          setCompanyName(data.companyName || "Poultry ERP");
        }
      } catch (error) {}
    })();
  }, []);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema)
  });
  const onSubmit = async values => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: values.email
        })
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error || "Request failed");
        return;
      }
      toast.success(data.message || "Password reset email sent if account exists");
      router.push("/auth/login");
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsLoading(false);
    }
  };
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
          <p className="text-muted-foreground">Enter your email to receive password reset instructions</p>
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
              className="h-11"
              {...register("email")}
              disabled={isLoading}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <Button
            type="submit"
            className="w-full h-11 bg-linear-to-r from-emerald-600 to-teal-600"
            disabled={isLoading}
          >
            {isLoading && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            {" Send Reset Link"}
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">Pakistan's #1 Poultry Management System</p>
      </Card>
    </div>
  );
}
