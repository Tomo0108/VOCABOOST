"use client";

import type { ReactNode } from "react";
import { Check, ChevronDown, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExampleBlock } from "@/components/app/example-block";
import { IpaLine } from "@/components/app/ipa-line";
import type { StoredAnswer } from "@/lib/session-checkpoint";
import { getWordById, type ToeicWord } from "@/lib/vocab";
import { meaningLabel } from "@/lib/quiz-options";
import { speakEnglish } from "@/lib/speak";
import { cn, focusRingLink } from "@/lib/utils";

type WordResult = {
  word: ToeicWord;
  /** 最初の1回で正解したか */
  firstTry: boolean;
  /** 間違えたあとの再出題で正解したか */
  recovered: boolean;
};

/** 再出題ぶんをまとめ、1単語1行にする（出題順） */
export function summarizeByWord(answers: StoredAnswer[]): WordResult[] {
  const byId = new Map<string, WordResult>();
  for (const a of answers) {
    const prev = byId.get(a.wordId);
    if (prev) {
      if (a.wasCorrect && !prev.firstTry) prev.recovered = true;
      continue;
    }
    const word = getWordById(a.wordId);
    if (word) byId.set(a.wordId, { word, firstTry: a.wasCorrect, recovered: false });
  }
  return [...byId.values()];
}

function headline(rate: number): string {
  if (rate === 100) return "全問正解！";
  if (rate >= 80) return "よくできました！";
  if (rate >= 50) return "あと少し！";
  return "まずは一歩。もう一度やってみましょう";
}

export function SessionResult({
  results,
  children,
}: {
  results: WordResult[];
  /** 次の操作（再テスト・続きなど） */
  children: ReactNode;
}) {
  const correct = results.filter((r) => r.firstTry).length;
  const rate = results.length > 0 ? Math.round((correct / results.length) * 100) : 0;
  // 復習しやすいよう、間違えた単語を先に並べる
  const ordered = [...results.filter((r) => !r.firstTry), ...results.filter((r) => r.firstTry)];

  return (
    <>
      <Card className="rounded-2xl border border-border/80 shadow-sm">
        <CardContent className="space-y-4 py-2 text-center">
          <p className="text-lg font-bold text-foreground">{headline(rate)}</p>
          <p className="leading-none text-foreground">
            <span className="text-5xl font-bold tabular-nums">{correct}</span>
            <span className="ml-1.5 text-lg text-muted-foreground tabular-nums">
              / {results.length} 単語
            </span>
          </p>
          <div
            className="flex h-3 overflow-hidden rounded-full bg-destructive/25"
            role="img"
            aria-label={`正答率 ${rate}パーセント`}
          >
            <div className="bg-success" style={{ width: `${rate}%` }} />
          </div>
          <p className="text-sm text-muted-foreground">
            1回目の正答率{" "}
            <span className="font-semibold tabular-nums text-foreground">{rate}%</span>
          </p>
        </CardContent>
      </Card>

      <div className="space-y-2.5">{children}</div>

      <Card className="rounded-2xl border border-border/80 shadow-sm">
        <CardHeader>
          <CardTitle className="font-semibold">振り返り</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border/60">
            {ordered.map((r) => (
              <li key={r.word.id}>
                <details className="group">
                  <summary
                    className={cn(
                      focusRingLink,
                      "flex cursor-pointer list-none items-center gap-3 rounded-lg py-3 [&::-webkit-details-marker]:hidden"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full",
                        r.firstTry
                          ? "bg-success text-success-foreground"
                          : "bg-destructive text-white dark:text-black"
                      )}
                    >
                      {r.firstTry ? (
                        <Check className="size-3.5" strokeWidth={3.5} aria-hidden />
                      ) : (
                        <X className="size-3.5" strokeWidth={3.5} aria-hidden />
                      )}
                      <span className="sr-only">{r.firstTry ? "正解" : "不正解"}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-foreground" lang="en">
                        {r.word.term}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {meaningLabel(r.word)}
                      </span>
                    </span>
                    {r.recovered ? (
                      <span className="shrink-0 text-xs font-semibold text-success-ink">
                        再出題で正解
                      </span>
                    ) : null}
                    <ChevronDown
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <div className="space-y-3 pb-4 pl-9">
                    <div className="flex items-center justify-between gap-2">
                      <IpaLine ipa={r.word.ipa} />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-lg"
                        aria-label={`${r.word.term} を読み上げ`}
                        onClick={() => speakEnglish(r.word.term)}
                      >
                        <Volume2 className="size-3.5" aria-hidden />
                        発音
                      </Button>
                    </div>
                    <ExampleBlock word={r.word} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
