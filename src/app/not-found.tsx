import Link from "next/link";
import { BookOpen, Home } from "lucide-react";
import { cn, focusRingLink } from "@/lib/utils";

export default function NotFound() {
  return (
    <div
      className={cn(
        "mx-auto min-h-[70vh] w-full max-w-md px-4 pb-16 pt-[max(2rem,env(safe-area-inset-top))]",
        "flex flex-col items-center justify-center text-center"
      )}
    >
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        ページが見つかりません
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        URL が間違っているか、移動した可能性があります。
      </p>
      <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
        <Link
          href="/"
          className={cn(
            focusRingLink,
            "inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary font-medium text-primary-foreground shadow-sm",
            "transition-opacity hover:opacity-95 active:opacity-90"
          )}
        >
          <Home className="h-4 w-4 opacity-90" aria-hidden />
          ホームへ
        </Link>
        <Link
          href="/study"
          className={cn(
            focusRingLink,
            "inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card font-medium text-foreground shadow-sm",
            "transition-colors hover:bg-muted/60"
          )}
        >
          <BookOpen className="h-4 w-4 opacity-80" aria-hidden />
          学習メニューへ
        </Link>
      </div>
    </div>
  );
}
