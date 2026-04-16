"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ToeicWord } from "@/lib/vocab";
import { Copy } from "lucide-react";
import { toast } from "sonner";

export function ExampleCopyButton({
  word,
  className,
}: {
  word: ToeicWord;
  className?: string;
}) {
  const en = word.exampleEn?.trim();
  const ja = word.exampleJa?.trim();
  if (!en && !ja) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground",
        className
      )}
      onClick={() => {
        const parts = [en, ja].filter(Boolean) as string[];
        void navigator.clipboard.writeText(parts.join("\n")).then(
          () => toast.success("例文をコピーしました"),
          () => toast.error("コピーできませんでした")
        );
      }}
    >
      <Copy className="h-3.5 w-3.5" aria-hidden />
      コピー
    </Button>
  );
}
