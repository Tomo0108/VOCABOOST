"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Rating } from "@/lib/srs";
import { cn, focusRingLink } from "@/lib/utils";

const CORRECT_RATINGS = [
  { id: "hard", label: "あいまい" },
  { id: "good", label: "覚えた" },
  { id: "easy", label: "余裕" },
] as const satisfies readonly { id: Rating; label: string }[];

/** 画面下に固定する回答結果。スクロールしなくても正誤と「次へ」が必ず見える */
export function FeedbackPanel({
  wasCorrect,
  answerText,
  streak,
  willRequeue,
  rating,
  dueLabels,
  busy,
  isLast,
  onSelectRating,
  onNext,
}: {
  wasCorrect: boolean;
  /** 「robust = 堅固な」のように、答えを1行で示す */
  answerText: string;
  /** この回答を含む連続正解数 */
  streak: number;
  willRequeue: boolean;
  rating: Rating;
  dueLabels: Record<Rating, string>;
  busy: boolean;
  isLast: boolean;
  onSelectRating: (rating: Rating) => void;
  onNext: () => void;
}) {
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section
      aria-label="回答結果"
      className={cn(
        "feedback-rise fixed inset-x-0 bottom-0 z-40 border-t-4 bg-card shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.25)]",
        wasCorrect ? "border-success" : "border-destructive"
      )}
    >
      <div className={wasCorrect ? "bg-success/12" : "bg-destructive/8"}>
        <div className="mx-auto grid max-w-md gap-3 px-4 pt-3.5 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] sm:px-5 short:gap-2 short:pt-2 short:pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] flat:max-w-4xl flat:grid-cols-[minmax(0,1fr)_auto_auto] flat:items-center flat:gap-3">
          <div className="flex items-center gap-3" role="status">
            <span
              className={cn(
                "answer-pop flex size-11 short:size-9 flat:max-md:hidden shrink-0 items-center justify-center rounded-full",
                wasCorrect
                  ? "bg-success text-success-foreground"
                  : "bg-destructive text-white dark:text-black"
              )}
              aria-hidden
            >
              {wasCorrect ? (
                <Check className="size-6" strokeWidth={3.5} />
              ) : (
                <X className="size-6" strokeWidth={3.5} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-xl font-bold leading-tight short:text-lg",
                  wasCorrect ? "text-success-ink" : "text-destructive"
                )}
              >
                {wasCorrect ? "正解！" : "不正解"}
              </p>
              <p className="mt-0.5 break-words text-sm font-medium leading-snug text-foreground">
                {answerText}
              </p>
            </div>
            {wasCorrect && streak >= 2 ? (
              <span className="shrink-0 rounded-full bg-success px-2.5 py-1 text-xs font-bold tabular-nums text-success-foreground">
                {streak}問連続
              </span>
            ) : null}
          </div>

          {wasCorrect ? (
            <div role="group" aria-label="覚え具合と次の復習" className="grid grid-cols-3 gap-2">
              {CORRECT_RATINGS.map((r) => {
                const active = rating === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={busy}
                    aria-pressed={active}
                    onClick={() => {
                      onSelectRating(r.id);
                      // 選んだあと Enter でそのまま次へ進めるようにする
                      nextRef.current?.focus({ preventScroll: true });
                    }}
                    className={cn(
                      focusRingLink,
                      "min-h-12 short:min-h-11 short:py-0.5 rounded-xl border-2 bg-card px-2 py-1.5 text-center whitespace-nowrap transition-colors",
                      active ? "border-success" : "border-border hover:border-foreground/30"
                    )}
                  >
                    <span className="block text-sm font-semibold text-foreground">{r.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      次は{dueLabels[r.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {willRequeue
                ? "このあともう一度出題します。間違いノートにも残ります。"
                : "間違いノートに残しました。あとで復習できます。"}
            </p>
          )}

          <Button
            ref={nextRef}
            type="button"
            className="h-13 w-full rounded-2xl text-base font-semibold short:h-11 flat:px-6"
            disabled={busy}
            onKeyDown={(e) => {
              // 回答時の Enter を押しっぱなしにして結果を読み飛ばすのを防ぐ
              if (e.repeat) e.preventDefault();
            }}
            onClick={onNext}
          >
            {isLast ? "結果を見る" : "次の問題へ"}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </section>
  );
}
