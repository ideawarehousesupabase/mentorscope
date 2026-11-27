import * as React from "react";
import { cn } from "@/lib/utils";

export function Alert({
  className,
  variant = "info",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: "info" | "success" | "warning" | "error";
}) {
  const styles = {
    info: "border-navy-200 bg-navy-50 text-navy-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-rose-200 bg-rose-50 text-rose-900",
  }[variant];

  return (
    <div
      role="alert"
      className={cn("rounded-md border px-4 py-3 text-sm", styles, className)}
      {...props}
    />
  );
}
