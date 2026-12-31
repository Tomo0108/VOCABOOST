"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  Home,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExampleBlock } from "@/components/app/example-block";
import { HelpHint, HelpSection } from "@/components/app/help-hint";
import { IpaLine } from "@/components/app/ipa-line";
import { PartOfSpeechDisplay } from "@/components/app/part-of-speech-display";
import { Screen } from "@/components/app/screen";
import { recordSolved } from "@/lib/activity";
import { recordMistake, setRetryQueue } from "@/lib/mistakes";
import { getProgress, rateWord, selectDueWords } from "@/lib/progress";
import { buildQuizOptions, meaningLabel, type QuizOption } from "@/lib/quiz-options";
import {
  clearSessionCheckpoint,
  saveSessionCheckpoint,
  stripResumeParam,
} from "@/lib/session-checkpoint";
import {
  consumeReloadOfThisSession,
  loadSession,
  parseSessionParams,
  type LoadedSession,
  type SessionMode,
} from "@/lib/session-loader";
import { insertRequeueAfter, reshuffleRemainingForDifficulty } from "@/lib/session-order";
import { speakEnglish } from "@/lib/speak";
import { formatDueIn, nextSrsState, type Rating } from "@/lib/srs";
import { cn, focusRingLink } from "@/lib/utils";
import { getAllWords } from "@/lib/vocab";
import { difficultyLabel, filterWordsByDifficulty, filterWordsByTrack } from "@/lib/word-meta";
import { AnswerOptions } from "./answer-options";
import { FeedbackPanel } from "./feedback-panel";
import { SessionResult, summarizeByWord } from "./session-result";

const MAX_REQUEUE_PER_WORD = 2;

const MODE_LABEL: Record<SessionMode, string> = {
  new: "新規",
  mix: "ミックス",
  review: "復習",
  mistakes: "今日の間違い",
  retry: "間違い再テスト",
};

const EMPTY_MESSAGE: Record<SessionMode, string> = {
  new: "未学習の単語が残っていません。",
  mix: "この条件に合う単語がありません。設定の「出題する難易度」を確認してください。",
  review: "いま復習する単語はありません。",
  mistakes: "今日間違えた単語はまだありません。",
  retry: "再テストする単語がありません。",
};

type Pending = { option: QuizOption; wasCorrect: boolean; rating: Rating; answeredAt: number };

const primaryLink = cn(
  buttonVariants(),
  focusRingLink,
  "h-13 w-full rounded-2xl text-base font-semibold"
);
const outlineLink = cn(
  buttonVariants({ variant: "outline" }),
  focusRingLink,
  "h-12 w-full rounded-2xl"
);

export function StudySessionClient() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const search = sp.toString();
  const params = useMemo(() => parseSessionParams(new URLSearchParams(search)), [search]);
  const { mode, n, offset, direction } = params;

  const [session, setSession] = useState<LoadedSession | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  /** 同じモードでまだ続けられるか（新規・復習） */
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const query = search ? `?${search}` : "";
      const reloaded = consumeReloadOfThisSession(query);
      try {
        const loaded = await loadSession(params, query, params.resume || reloaded);
        if (cancelled) return;
        setPending(null);
        setSession(loaded);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, [params, search]);

  const words = session?.words;
  const idx = session?.idx ?? 0;
  const current = words?.[idx];
  const done = words !== undefined && words.length > 0 && idx >= words.length;
  const prefs = session?.prefs;
  const autoSpeak = prefs?.autoSpeakEnglish ?? false;

  const options = useMemo(() => {
    if (!current) return [];
    const pool = filterWordsByTrack(getAllWords(), prefs?.includeDailyVocab ?? false);
    return buildQuizOptions(current, pool, direction);
    // idx: 同じ単語が続けて再出題されたときも選択肢を作り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, idx, direction, prefs?.includeDailyVocab]);

  const started = idx > 0 || pending !== null;

  /** 1問でも進めたら途中経過を保存する（開いただけで前回の中断データを消さない） */
  useEffect(() => {
    if (!session || !current || !started) return;
    void saveSessionCheckpoint({
      pathname,
      search: stripResumeParam(search),
      idx: session.idx,
      wordIds: session.words.map((w) => w.id),
      baseCount: session.baseCount,
      mixSeed: session.mixSeed,
      answers: session.answers,
    }).catch(() => {});
  }, [session, current, started, pathname, search]);

  useEffect(() => {
    if (!done || !session) return;
    void clearSessionCheckpoint();
    if (mode !== "new" && mode !== "review") return;
    let cancelled = false;
    void getProgress().then((progress) => {
      if (cancelled) return;
      if (mode === "review") {
        setHasMore(selectDueWords(progress, session.prefs, session.levels).length > 0);
        return;
      }
      const pool = filterWordsByDifficulty(
        filterWordsByTrack(getAllWords(), session.prefs.includeDailyVocab),
        session.levels
      );
      setHasMore(pool.some((w) => !progress[w.id]));
    });
    return () => {
      cancelled = true;
    };
  }, [done, session, mode]);

  /** 回答の途中でタブを閉じると、その1問が記録されないため確認を出す */
  const hasPending = pending !== null;
  useEffect(() => {
    if (!hasPending) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasPending]);

  /** 自動読み上げ: 英→和は出題時と回答後、和→英は答えが分かってしまうため回答後のみ */
  const currentTerm = current?.term;
  useEffect(() => {
    if (!autoSpeak || !currentTerm) return;
    if (direction === "ja-en" && !hasPending) return;
    speakEnglish(currentTerm);
  }, [autoSpeak, currentTerm, idx, direction, hasPending]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [idx]);

  const pick = useCallback(
    (option: QuizOption) => {
      if (!current || pending) return;
      const wasCorrect = option.wordId === current.id;
      setPending({
        option,
        wasCorrect,
        rating: wasCorrect ? "good" : "again",
        answeredAt: Date.now(),
      });
    },
    [current, pending]
  );

  const goNext = useCallback(async () => {
    if (!session || !current || !pending || saving) return;
    setSaving(true);
    try {
      await rateWord(current.id, pending.rating, {
        compactSchedule: session.prefs.compactSchedule,
      });
      if (!pending.wasCorrect) await recordMistake(current.id);
      await recordSolved(1);
    } catch {
      toast.error("記録を保存できませんでした。もう一度お試しください。");
      setSaving(false);
      return;
    }
    const nextIdx = session.idx + 1;
    const answers = [
      ...session.answers,
      {
        wordId: current.id,
        wasCorrect: pending.wasCorrect,
        pickedWordId: pending.option.wordId,
        direction,
      },
    ];
    const nextWords =
      !pending.wasCorrect && canRequeue(session, current.id)
        ? insertRequeueAfter(session.words, session.idx, current, 2)
        : session.words;
    setSession({
      ...session,
      progress: await getProgress(),
      words: reshuffleRemainingForDifficulty(nextWords, nextIdx, answers),
      idx: nextIdx,
      answers,
    });
    setPending(null);
    setSaving(false);
  }, [session, current, pending, saving, direction]);

  useEffect(() => {
    if (!current || leaveOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if (pending) {
        // ボタンにフォーカスがあるときは、そのボタン本来の動作に任せる
        if (e.key === "Enter" && !el.closest("button, a, summary")) {
          e.preventDefault();
          void goNext();
        }
        return;
      }
      const option = /^[1-4]$/.test(e.key) ? options[Number(e.key) - 1] : undefined;
      if (!option) return;
      e.preventDefault();
      pick(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, leaveOpen, options, pending, pick, goNext]);

  const dueLabels = useMemo((): Record<Rating, string> => {
    const now = pending?.answeredAt ?? 0;
    const label = (rating: Rating) => {
      if (!session || !current) return "";
      const next = nextSrsState(session.progress[current.id], rating, {
        compactSchedule: session.prefs.compactSchedule,
        now,
      });
      return formatDueIn(next.dueAt, now);
    };
    return {
      again: label("again"),
      hard: label("hard"),
      good: label("good"),
      easy: label("easy"),
    };
  }, [session, current, pending?.answeredAt]);

  const title = `${MODE_LABEL[mode]}${direction === "ja-en" ? "（和→英）" : ""}`;
  const dirQuery = direction === "ja-en" ? "&dir=ja-en" : "";
  const diffQuery = params.levels ? `&diff=${params.levels.join(",")}` : "";

  if (loadFailed) {
    return (
      <Screen title={title} backHref="/study">
        <Card className="rounded-2xl border border-border/80 shadow-sm">
          <CardContent className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              学習データを読み込めませんでした。ブラウザのプライベートモードを解除するか、再読み込みしてください。
            </p>
            <Button
              className="h-12 w-full rounded-2xl"
              onClick={() => window.location.reload()}
            >
              再読み込み
            </Button>
          </CardContent>
        </Card>
      </Screen>
    );
  }

  if (!session || !words) {
    return (
      <Screen title={title} backHref="/study">
        <p className="py-14 text-center text-sm text-muted-foreground" role="status">
          読み込み中…
        </p>
      </Screen>
    );
  }

  if (words.length === 0) {
    return (
      <Screen title={title} backHref="/study">
        <Card className="rounded-2xl border border-border/80 shadow-sm">
          <CardContent className="space-y-3 py-2">
            <p className="pb-1 text-sm text-muted-foreground">
              {mode === "mix" && session.poolSize > 0
                ? "最後の単語まで進みました。"
                : EMPTY_MESSAGE[mode]}
            </p>
            {session.poolSize > 0 ? (
              <Link
                href={`/study/session?mode=mix&n=10${dirQuery}${diffQuery}`}
                className={primaryLink}
              >
                ミックス10単語を始める
              </Link>
            ) : (
              <Link href="/settings" className={primaryLink}>
                設定を開く
              </Link>
            )}
            <Link href="/study" className={outlineLink}>
              学習メニューへ
            </Link>
          </CardContent>
        </Card>
      </Screen>
    );
  }

  if (done || !current) {
    const results = summarizeByWord(session.answers);
    const wrongIds = results.filter((r) => !r.firstTry).map((r) => r.word.id);
    const nextOffset = offset + session.baseCount;
    const nextHref =
      mode === "mix" && nextOffset < session.poolSize
        ? `/study/session?mode=mix&n=${n}&offset=${nextOffset}&seed=${encodeURIComponent(session.mixSeed ?? "")}${dirQuery}${diffQuery}`
        : (mode === "new" || mode === "review") && hasMore
          ? `/study/session?mode=${mode}&n=${n}${dirQuery}${diffQuery}`
          : null;

    const start = (href: string) => {
      // 同じ URL でも新しいセットとして開始させる
      router.push(`${href}&_t=${Date.now()}`);
    };

    return (
      <Screen title="結果" icon={<Check className="h-5 w-5" />} backHref="/study">
        <SessionResult results={results}>
          {nextHref ? (
            <Button
              className="h-13 w-full rounded-2xl text-base font-semibold"
              onClick={() => start(nextHref)}
            >
              {mode === "review" ? "復習を続ける" : `次の${n}単語を始める`}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          ) : null}
          {wrongIds.length > 0 ? (
            <Button
              variant={nextHref ? "outline" : "default"}
              className="h-12 w-full rounded-2xl"
              onClick={() =>
                void setRetryQueue(wrongIds).then(
                  () => start(`/study/session?mode=retry${dirQuery}`),
                  () => toast.error("再テストを開始できませんでした")
                )
              }
            >
              <RotateCcw className="size-4" aria-hidden />
              間違えた {wrongIds.length} 単語だけ再テスト
            </Button>
          ) : null}
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/study" className={outlineLink}>
              <BookOpen className="size-4" aria-hidden />
              学習メニュー
            </Link>
            <Link href="/" className={outlineLink}>
              <Home className="size-4" aria-hidden />
              ホーム
            </Link>
          </div>
        </SessionResult>
      </Screen>
    );
  }

  const correctCount =
    session.answers.filter((a) => a.wasCorrect).length + (pending?.wasCorrect ? 1 : 0);
  const wrongCount =
    session.answers.filter((a) => !a.wasCorrect).length +
    (pending && !pending.wasCorrect ? 1 : 0);
  const willRequeue = pending !== null && !pending.wasCorrect && canRequeue(session, current.id);
  const total = words.length + (willRequeue ? 1 : 0);
  const answeredCount = idx + (pending ? 1 : 0);
  const isRepeat = words.slice(0, idx).some((w) => w.id === current.id);
  const levelNote =
    session.levels.length < 3 && (mode === "new" || mode === "mix" || mode === "review")
      ? `難易度：${session.levels.map(difficultyLabel).join("・")}`
      : undefined;

  let streak = 0;
  if (pending?.wasCorrect) {
    streak = 1;
    for (let i = session.answers.length - 1; i >= 0 && session.answers[i]!.wasCorrect; i--) {
      streak += 1;
    }
  }

  return (
    <>
      <Screen
        title={title}
        subtitle={levelNote}
        titleHelp={
          <HelpHint label="学習の進め方">
            <HelpSection title="答え方">
              <p>
                {direction === "ja-en"
                  ? "和訳に合う英単語を4つから選びます。"
                  : "英単語に合う和訳を4つから選びます。"}
                キーボードの1〜4でも答えられます。
              </p>
            </HelpSection>
            <HelpSection title="回答のあと">
              <p>
                正解したら、覚え具合で次の復習日を選べます。そのまま進むと「覚えた」になります。間違えた単語は少しあとにもう一度出ます。
              </p>
            </HelpSection>
          </HelpHint>
        }
        renderBack={
          <button
            type="button"
            onClick={() => (started ? setLeaveOpen(true) : router.push("/study"))}
            className={cn(
              focusRingLink,
              "inline-flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:text-foreground active:bg-muted/60"
            )}
            aria-label="学習を中断"
          >
            <X className="h-5 w-5" />
          </button>
        }
      >
        <div className="space-y-2 short:space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground tabular-nums">
              残り {total - answeredCount} 問
            </span>
            <span className="flex items-center gap-3 font-semibold tabular-nums">
              <span className="flex items-center gap-1 text-success-ink">
                <Check className="size-4" strokeWidth={3} aria-hidden />
                <span className="sr-only">正解</span>
                {correctCount}
              </span>
              <span className="flex items-center gap-1 text-destructive">
                <X className="size-4" strokeWidth={3} aria-hidden />
                <span className="sr-only">不正解</span>
                {wrongCount}
              </span>
            </span>
          </div>
          <Progress
            className="[&_[data-slot=progress-track]]:h-2"
            aria-label="進み具合"
            value={Math.round((answeredCount / total) * 100)}
          />
        </div>

        <div className="flex items-start justify-between gap-3 px-1 py-2 short:py-0">
          <div className="min-w-0 space-y-1.5" aria-live="polite" aria-atomic="true">
            {isRepeat ? (
              <p className="text-xs font-semibold text-destructive">さっき間違えた単語</p>
            ) : null}
            <div className="flex items-center gap-3">
              {(prefs?.showPartOfSpeechInQuestion ?? true) && current.partOfSpeech ? (
                <PartOfSpeechDisplay partOfSpeech={current.partOfSpeech} />
              ) : null}
              {direction === "en-ja" ? (
                <p
                  className="min-w-0 break-words text-[2rem] short:text-[1.75rem] flat:text-2xl font-bold leading-tight tracking-tight"
                  lang="en"
                >
                  {current.term}
                </p>
              ) : (
                <p className="min-w-0 break-words text-2xl font-bold leading-snug">
                  {meaningLabel(current)}
                </p>
              )}
            </div>
            {direction === "en-ja" || pending ? <IpaLine ipa={current.ipa} /> : null}
          </div>
          {direction === "en-ja" || pending ? (
            <Button
              type="button"
              variant="outline"
              className="size-11 shrink-0 rounded-xl"
              aria-label="英語を読み上げ"
              onClick={() => speakEnglish(current.term)}
            >
              <Volume2 className="size-5" aria-hidden />
            </Button>
          ) : null}
        </div>

        <AnswerOptions
          key={idx}
          options={options}
          correctWordId={current.id}
          pickedWordId={pending?.option.wordId ?? null}
          direction={direction}
          onPick={pick}
        />

        {pending && (prefs?.showExample ?? true) ? (
          <div className="px-1 pt-1">
            <ExampleBlock word={current} />
          </div>
        ) : null}
        {/* 下部の結果パネルに本文が隠れないための余白 */}
        {pending ? <div className="h-28 short:h-16 flat:h-0" aria-hidden /> : null}
      </Screen>

      {pending ? (
        <FeedbackPanel
          key={idx}
          wasCorrect={pending.wasCorrect}
          answerText={`${current.term} ＝ ${current.meaningJa}`}
          streak={streak}
          willRequeue={willRequeue}
          rating={pending.rating}
          dueLabels={dueLabels}
          busy={saving}
          isLast={answeredCount >= total}
          onSelectRating={(rating) => setPending({ ...pending, rating })}
          onNext={() => void goNext()}
        />
      ) : null}

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>学習を中断しますか？</DialogTitle>
            <DialogDescription>
              ここまでの結果は保存されています。ホームの「続きから再開」で、この問題から再開できます。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setLeaveOpen(false)}
            >
              学習を続ける
            </Button>
            <Button type="button" className="h-11" onClick={() => router.push("/study")}>
              中断する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** 間違えた語の再出題は、1セットにつき上限回数まで */
function canRequeue(session: LoadedSession, wordId: string): boolean {
  return session.words.filter((w) => w.id === wordId).length <= MAX_REQUEUE_PER_WORD;
}
