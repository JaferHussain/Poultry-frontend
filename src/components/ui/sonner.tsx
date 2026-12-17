import type { ToasterProps } from "sonner";
import { CircleCheck, Info, TriangleAlert, OctagonX, LoaderCircle } from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as ToasterPrimitive } from "sonner";
export const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();
  return (
    <ToasterPrimitive
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <OctagonX className="size-4" />,
        loading: <LoaderCircle className="size-4 animate-spin" />
      }}
      style={{
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)"
      } as React.CSSProperties}
      {...props}
    />
  );
};
