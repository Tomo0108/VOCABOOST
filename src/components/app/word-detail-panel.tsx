"use client";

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
import { speakEnglish } from "@/lib/speak";
import { Volume2 } from "lucide-react";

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
        <div className="min-w-0 space-y-1">
          <h2 className="break-words text-3xl font-semibold tracking-tight text-foreground">
            {word.term}
          </h2>
          <IpaLine ipa={word.ipa} />
          {word.partOfSpeech ? (
            <PartOfSpeechDisplay partOfSpeech={word.partOfSpeech} size="lg" />
          ) : (
            <p className="text-sm text-muted-foreground">品詞未分類</p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0 rounded-xl"
          aria-label="英語を読み上げ"
          onClick={() => speakEnglish(word.term)}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-1 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 text-sm">
        <p className="text-xs font-medium text-muted-foreground">和訳</p>
        <p className="font-medium text-foreground">{correctMeaning}</p>
      </div>

      <ExampleBlock word={word} />
    </div>
  );
}
