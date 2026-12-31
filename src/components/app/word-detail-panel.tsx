"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ToeicWord } from "@/lib/vocab";
import { ExampleBlock } from "@/components/app/example-block";
import { IpaLine } from "@/components/app/ipa-line";
import {
  difficultyLabel,
  formatSceneTagLabel,
  getSceneTags,
  getWordDifficulty,
} from "@/lib/word-meta";
import { PartOfSpeechDisplay } from "@/components/app/part-of-speech-display";
import { getProgress } from "@/lib/progress";
import { speakEnglish } from "@/lib/speak";
import { formatDueIn } from "@/lib/srs";
import { Volume2 } from "lucide-react";

/** 「次の復習：3日後」など。読み込み前は null */
function useReviewStatus(wordId: string): string | null {
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void getProgress().then((progress) => {
      if (cancelled) return;
      const now = Date.now();
      const s = progress[wordId];
      setStatus(
        !s ? "まだ学習していません" : s.dueAt <= now ? "いま復習できます" : formatDueIn(s.dueAt, now)
      );
    });
    return () => {
      cancelled = true;
    };
  }, [wordId]);
  return status;
}

export function WordDetailPanel({
  word,
  className,
}: {
  word: ToeicWord;
  className?: string;
}) {
  const correctMeaning = word.meaningJa?.trim() || "—";
  const d = getWordDifficulty(word);
  const scenes = getSceneTags(word);
  const reviewStatus = useReviewStatus(word.id);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="font-normal tabular-nums">
          難易度 {d}（{difficultyLabel(d)}）
        </Badge>
        {scenes.map((tag) => (
          <Badge
            key={tag}
            variant="secondary"
            className={cn(
              "font-normal",
              tag === "daily" && "bg-amber-500/15 text-amber-900 dark:text-amber-100"
            )}
          >
            {formatSceneTagLabel(tag)}
          </Badge>
        ))}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-3">
            {word.partOfSpeech ? <PartOfSpeechDisplay partOfSpeech={word.partOfSpeech} /> : null}
            <h2
              className="min-w-0 break-words text-3xl font-bold leading-tight tracking-tight text-foreground"
              lang="en"
            >
              {word.term}
            </h2>
          </div>
          <IpaLine ipa={word.ipa} />
        </div>
        <Button
          type="button"
          variant="outline"
          className="size-11 shrink-0 rounded-xl"
          aria-label="英語を読み上げ"
          onClick={() => speakEnglish(word.term)}
        >
          <Volume2 className="size-5" aria-hidden />
        </Button>
      </div>

      <div className="space-y-1 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 text-sm">
        <p className="text-xs font-medium text-muted-foreground">和訳</p>
        <p className="text-base font-semibold text-foreground">{correctMeaning}</p>
      </div>

      <p className="flex min-h-5 items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">次の復習</span>
        <span className="font-medium text-foreground">{reviewStatus}</span>
      </p>

      <ExampleBlock word={word} />
    </div>
  );
}
