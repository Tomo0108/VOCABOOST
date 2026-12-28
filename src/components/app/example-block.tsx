"use client";

import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExampleCopyButton } from "@/components/app/example-copy-button";
import { splitExampleAroundTerm } from "@/lib/example-svoc";
import { speakEnglish } from "@/lib/speak";
import type { ToeicWord } from "@/lib/vocab";

/** 例文（英・日）と読み上げ・コピー。学習中・結果・単語詳細で共用 */
export function ExampleBlock({ word }: { word: ToeicWord }) {
  if (!word.exampleEn) {
    return (
      <p className="text-sm text-muted-foreground">この単語には例文が登録されていません。</p>
    );
  }
  const ex = splitExampleAroundTerm(word.exampleEn, word.term, word.partOfSpeech);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">例文</p>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            aria-label="例文を読み上げ"
            onClick={() => speakEnglish(word.exampleEn!)}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden />
            聞く
          </Button>
          <ExampleCopyButton word={word} className="h-9" />
        </div>
      </div>
      <p className="text-[0.9375rem] font-medium leading-relaxed text-foreground" lang="en">
        {ex.found ? (
          <>
            {ex.before}
            <mark className="rounded-md bg-amber-400/35 px-1 py-0.5 font-semibold text-amber-950 dark:bg-amber-400/25 dark:text-amber-50">
              {ex.match}
            </mark>
            {ex.after}
          </>
        ) : (
          word.exampleEn
        )}
      </p>
      {word.exampleJa ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{word.exampleJa}</p>
      ) : null}
    </div>
  );
}
