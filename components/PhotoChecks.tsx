import type { PhotoCheck } from "@/lib/client/image";

const DOT: Record<PhotoCheck["level"], string> = {
  pass: "bg-emerald-500",
  warn: "bg-amber-400",
  fail: "bg-rose-500",
};

export function PhotoChecks({ checks }: { checks: PhotoCheck[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {checks.map((c) => (
        <li key={c.id} className="flex items-start gap-2">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[c.level]}`} aria-hidden />
          <span>
            <span className="font-medium">{c.label}</span>
            <span className="sr-only"> ({c.level})</span>
            <span className="text-stone-500"> · {c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
