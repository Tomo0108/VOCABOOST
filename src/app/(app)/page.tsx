"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, Flame, Play, RotateCcw, Sparkles } from "lucide-react";
import { AppWordmark } from "@/components/app/wordmark";
import { buttonVariants } from "@/components/ui/button";
import { getActivityBuckets, getLearningStreakDays, sumSolvedOnDay } from "@/lib/activity";
import { countTodaysMistakes } from "@/lib/mistakes";
import { getHomeStats } from "@/lib/progress";
import {
  getSessionCheckpoint,
  resumeHref,
  type SessionCheckpoint,
} from "@/lib/session-checkpoint";
import { cn, focusRingLink } from "@/lib/utils";

type HomeData = {
  due: number;
  touched: number;
  total: number;
  todayMistakes: number;
  todaySolved: number;
  streakDays: number;
  resume: SessionCheckpoint | null;
};

const MAX_REVIEW = 30;

const primaryCta = cn(
  buttonVariants(),
  focusRingLink,
  "h-14 w-full gap-2 rounded-2xl text-base font-semibold shadow-sm"
);
const secondaryCta = cn(
  buttonVariants({ variant: "outline" }),
  focusRingLink,
  "h-12 w-full gap-2 rounded-2xl"
);

async function loadHomeData(): Promise<HomeData> {
  const [stats, buckets, todayMistakes, resume] = await Promise.all([
    getHomeStats(),
    getActivityBuckets(),
    countTodaysMistakes(),
    getSessionCheckpoint(),
  ]);
  return {
    due: stats.dueCount,
    touched: stats.touchedCount,
    total: stats.listWordCount,
    todayMistakes,
    todaySolved: sumSolvedOnDay(buckets, new Date()),
    streakDays: getLearningStreakDays(buckets),
    resume,
  };
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      void loadHomeData().then(
        (d) => {
          if (!cancelled) setData(d);
        },
        () => {}
      );
    refresh();
    // 時間がたって復習期限が来た単語を、アプリに戻ったときに反映する
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const percent =
    data && data.total > 0 ? Math.round((data.touched / data.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Vocaboost</h1>
      <div className="flex w-full justify-center px-1 pt-1">
        <AppWordmark size="hero" />
      </div>

      <section
        className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm"
        aria-labelledby="home-primary-cta"
        aria-busy={data === null}
      >
        {data === null ? (
          <div className="space-y-4" role="status">
            <span className="sr-only">読み込み中</span>
            <div className="h-7 w-48 animate-pulse rounded-lg bg-muted" />
            <div className="h-14 animate-pulse rounded-2xl bg-muted" />
          </div>
        ) : (
          <HomeActions data={data} />
        )}
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">今日解いた問題</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {data?.todaySolved ?? "—"}
            <span className="ml-1 text-sm font-medium text-muted-foreground">問</span>
          </p>
        </div>
        <div className="rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-sm">
          <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Flame
              className={cn(
                "size-3.5",
                data && data.streakDays > 0 && "text-orange-600 dark:text-orange-400"
              )}
              aria-hidden
            />
            連続学習
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {data?.streakDays ?? "—"}
            <span className="ml-1 text-sm font-medium text-muted-foreground">日</span>
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">単語の進み具合</h2>
          <span className="text-sm font-semibold tabular-nums">{percent}%</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 divide-x divide-border/70 text-center">
          {(
            [
              ["復習待ち", data?.due, "due"],
              ["学習済み", data?.touched, "learned"],
              ["すべて", data?.total, "all"],
            ] as const
          ).map(([label, value, filter]) => (
            <Link
              key={filter}
              href={filter === "all" ? "/words" : `/words?filter=${filter}`}
              className={cn(
                focusRingLink,
                "px-2 py-1.5 transition-colors first:rounded-l-lg last:rounded-r-lg hover:bg-muted/50"
              )}
            >
              <span className="block text-lg font-semibold tabular-nums">{value ?? "—"}</span>
              <span className="block text-xs text-muted-foreground">{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** いちばん先にやることを1つだけ目立たせる: 続き → 復習 → 新規 */
function HomeActions({ data }: { data: HomeData }) {
  const { resume, due, touched, total, todayMistakes } = data;
  const reviewCount = Math.min(due, MAX_REVIEW);
  const allTouched = touched >= total;

  const resumeLink = resume ? (
    <Link href={resumeHref(resume)} className={primaryCta}>
      <Play className="size-5" aria-hidden />
      続きから再開（{resume.idx + 1} / {resume.wordIds.length}）
    </Link>
  ) : null;
  const reviewLink =
    due > 0 ? (
      <Link
        href={`/study/session?mode=review&n=${reviewCount}`}
        className={resume ? secondaryCta : primaryCta}
      >
        <Clock className="size-5" aria-hidden />
        {reviewCount}単語を復習する
      </Link>
    ) : null;
  const isPrimary = !resume && due === 0;

  return (
    <div className="space-y-4">
      <p id="home-primary-cta" className="text-lg font-bold leading-snug">
        {resume
          ? "途中の学習があります"
          : due > 0
            ? `復習する単語が ${due} あります`
            : "新しい単語を覚えましょう"}
      </p>
      <div className="space-y-2.5">
        {resumeLink}
        {reviewLink}
        <Link
          href={allTouched ? "/study/session?mode=mix&n=10" : "/study/session?mode=new&n=10"}
          className={isPrimary ? primaryCta : secondaryCta}
        >
          <Sparkles className="size-5" aria-hidden />
          {allTouched ? "ミックス10単語を始める" : "新規10単語を始める"}
          {isPrimary ? <ArrowRight className="size-4" aria-hidden /> : null}
        </Link>
        {todayMistakes > 0 ? (
          <Link href="/mistakes" className={secondaryCta}>
            <RotateCcw className="size-4" aria-hidden />
            今日の間違い {todayMistakes} 単語を見直す
          </Link>
        ) : null}
      </div>
    </div>
  );
}
