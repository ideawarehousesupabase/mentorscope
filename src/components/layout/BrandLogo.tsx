import { ShieldCheck } from "lucide-react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-900 text-teal-100">
        <ShieldCheck className="h-5 w-5 text-teal-400" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-navy-900">
            MentorScope
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Evidence &amp; QA
          </span>
        </div>
      )}
    </div>
  );
}
