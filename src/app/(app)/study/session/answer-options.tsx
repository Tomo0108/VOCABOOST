"use client";

import { Check, X } from "lucide-react";
import { getWordById } from "@/lib/vocab";
import { meaningLabel, type QuizDirection, type QuizOption } from "@/lib/quiz-options";
import { cn, focusRingLink } from "@/lib/utils";

/**
 * 4択。回答後もその場に残し、正解（緑＋チェック）と選んだ誤答（赤＋×）を示す。
 * 色だけに頼らないよう、アイコンと「正解」「あなたの回答」の文字も付ける。
 */
export function AnswerOptions({
  options,
  correctWordId,
  pickedWordId,
  direction,
  onPick,
}: {
  options: QuizOption[];
  correctWordId: string;
  /** 未回答なら null */
  pickedWordId: string | null;
  direction: QuizDirection;
  onPick: (option: QuizOption) => void;
}) {
  const answered = pickedWordId !== null;
  return (
    <ul className="grid gap-2.5 short:gap-1.5 flat:grid-cols-2">
      {options.map((option, i) => {
        const isCorrect = answered && option.wordId === correctWordId;
        const isWrongPick = answered && !isCorrect && option.wordId === pickedWordId;
        const source = isWrongPick ? getWordById(option.wordId) : undefined;
        const sourceNote = source
          ? direction === "en-ja"
            ? `${source.term} の意味`
            : `意味は「${meaningLabel(source)}」`
          : null;
        return (
          <li key={option.wordId}>
            <button
              type="button"
              disabled={answered}
              onClick={() => onPick(option)}
              className={cn(
                focusRingLink,
                "flex h-full min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left short:min-h-11 short:py-1.5 flat:min-h-10 flat:py-1 text-base font-medium leading-snug transition-colors",
                !answered &&
                  "border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/50 active:bg-muted",
                isCorrect && "border-success bg-success/12 text-foreground",
                isWrongPick && "border-destructive bg-destructive/8 text-foreground",
                answered &&
                  !isCorrect &&
                  !isWrongPick &&
                  "border-border/60 bg-card text-muted-foreground opacity-60"
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                  isCorrect
                    ? "answer-pop bg-success text-success-foreground"
                    : isWrongPick
                      ? "bg-destructive text-white dark:text-black"
                      : "bg-muted text-muted-foreground"
                )}
                aria-hidden
              >
                {isCorrect ? (
                  <Check className="size-4" strokeWidth={3} />
                ) : isWrongPick ? (
                  <X className="size-4" strokeWidth={3} />
                ) : (
                  i + 1
                )}
              </span>
              <span className="min-w-0 flex-1 break-words">
                <span lang={direction === "ja-en" ? "en" : undefined}>{option.label}</span>
                {sourceNote ? (
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                    {sourceNote}
                  </span>
                ) : null}
              </span>
              {isCorrect ? (
                <span className="shrink-0 text-xs font-bold text-success-ink">正解</span>
              ) : isWrongPick ? (
                <span className="shrink-0 text-xs font-bold text-destructive">あなたの回答</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
