import { cn } from "@/lib/utils";

export function IpaLine({
  ipa,
  className,
  size = "md",
}: {
  ipa?: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const t = ipa?.trim();
  if (!t) return null;
  return (
    <p
      className={cn(
        "font-mono text-muted-foreground",
        size === "sm" ? "text-xs" : "text-sm",
        className
      )}
      lang="en"
    >
      /{t}/
    </p>
  );
}
