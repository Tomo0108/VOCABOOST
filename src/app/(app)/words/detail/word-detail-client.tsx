"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Screen } from "@/components/app/screen";
import { WordDetailPanel } from "@/components/app/word-detail-panel";
import { getWordById } from "@/lib/vocab";
import { BookOpen } from "lucide-react";
import { ChevronLeft } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { hasInAppHistory } from "@/lib/in-app-history";
import { cn, focusRingLink } from "@/lib/utils";

export default function WordDetailClient() {
  const word = getWordById(useSearchParams().get("id") ?? "");
  const router = useRouter();
  /** 一覧の検索・絞り込みや間違いノートなど、来た画面へ戻る */
  const goBack = () => {
    if (hasInAppHistory()) router.back();
    else router.push("/words");
  };

  return (
    <Screen
      title="単語"
      icon={<BookOpen className="h-5 w-5" />}
      renderBack={
        <button
          type="button"
          onClick={goBack}
          aria-label="戻る"
          className={cn(
            focusRingLink,
            "inline-flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:text-foreground active:bg-muted/60"
          )}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      }
    >
      <Card className="rounded-2xl border border-border/80 bg-card shadow-sm">
        <CardContent className="px-5 py-1">
          {word ? (
            <WordDetailPanel word={word} />
          ) : (
            <p className="text-sm text-muted-foreground">この単語は収録されていません。</p>
          )}
        </CardContent>
      </Card>
      <Link
        href="/words"
        className={cn(
          focusRingLink,
          "inline-flex h-11 w-full items-center justify-center rounded-2xl border border-border/60 bg-background text-sm font-medium",
          "transition-colors hover:bg-muted/80"
        )}
      >
        単語一覧へ
      </Link>
    </Screen>
  );
}
