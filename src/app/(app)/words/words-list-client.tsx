"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Screen } from "@/components/app/screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAllWords, type ToeicWord } from "@/lib/vocab";
import { getProgress, selectDueWords } from "@/lib/progress";
import { getPreferences } from "@/lib/preferences";
import {
  WORD_CATEGORY_IDS,
  WORD_CATEGORY_LABELS,
  type WordCategoryId,
  SCENE_TAG_IDS,
  SCENE_TAG_LABELS,
  type SceneTagId,
  getWordCategoryId,
  filterWordsByTrack,
  filterWordsByScene,
  isSceneTagId,
  wordHref,
} from "@/lib/word-meta";
import { BookOpen, ChevronRight, Search } from "lucide-react";
import { cn, focusRingLink } from "@/lib/utils";

type ListFilter = "all" | "due" | "learned";

/** 1,300語超を一度に描画すると重いため、少しずつ表示する */
const PAGE_SIZE = 60;

export function WordsListClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const filterParam = sp.get("filter");
  const filter: ListFilter =
    filterParam === "due" || filterParam === "learned" ? filterParam : "all";
  const categoryParam = sp.get("category") as WordCategoryId | null;
  const safeCategory: WordCategoryId | "all" =
    categoryParam && WORD_CATEGORY_IDS.includes(categoryParam as WordCategoryId)
      ? categoryParam
      : "all";
  const sceneParam = sp.get("scene");
  const safeScene: SceneTagId | "all" =
    sceneParam && isSceneTagId(sceneParam) ? sceneParam : "all";

  const [dueSet, setDueSet] = useState<Set<string> | null>(null);
  const [learnedSet, setLearnedSet] = useState<Set<string> | null>(null);
  const [includeDaily, setIncludeDaily] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => sp.get("q") ?? "");
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [progress, prefs] = await Promise.all([
        getProgress(),
        getPreferences(),
      ]);
      if (cancelled) return;
      setDueSet(new Set(selectDueWords(progress, prefs).map((w) => w.id)));
      setLearnedSet(new Set(Object.keys(progress)));
      setIncludeDaily(prefs.includeDailyVocab);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const allWords = useMemo(() => getAllWords(), []);

  const searchNorm = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    let list: ToeicWord[] = filterWordsByTrack(allWords, includeDaily);
    list = filterWordsByScene(list, safeScene);
    if (filter === "due" && dueSet) {
      list = list.filter((w) => dueSet.has(w.id));
    } else if (filter === "learned" && learnedSet) {
      list = list.filter((w) => learnedSet.has(w.id));
    }
    if (safeCategory !== "all") {
      list = list.filter((w) => getWordCategoryId(w) === safeCategory);
    }
    if (searchNorm.length > 0) {
      list = list.filter((w) => {
        const term = w.term.toLowerCase();
        const ja = (w.meaningJa ?? "").toLowerCase();
        return term.includes(searchNorm) || ja.includes(searchNorm);
      });
    }
    return [...list].sort((a, b) => a.term.localeCompare(b.term));
  }, [
    allWords,
    filter,
    dueSet,
    learnedSet,
    safeCategory,
    safeScene,
    includeDaily,
    searchNorm,
  ]);

  const buildHref = (next: {
    filter?: ListFilter;
    category?: WordCategoryId | "all";
    scene?: SceneTagId | "all";
    q?: string;
  }) => {
    const p = new URLSearchParams();
    const f = next.filter !== undefined ? next.filter : filter;
    if (f !== "all") p.set("filter", f);
    const c = next.category !== undefined ? next.category : safeCategory;
    if (c !== "all") p.set("category", c);
    const s = next.scene !== undefined ? next.scene : safeScene;
    if (s !== "all") p.set("scene", s);
    const text = (next.q ?? search).trim();
    if (text) p.set("q", text);
    const q = p.toString();
    return q ? `/words?${q}` : "/words";
  };

  return (
    <Screen
      title="単語一覧"
      icon={<BookOpen className="h-5 w-5" />}
      backHref="/"
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          onChange={(e) => {
            const q = e.target.value;
            setSearch(q);
            setLimit(PAGE_SIZE);
            // 単語詳細から戻ったときに検索語が残るよう URL にも入れる
            window.history.replaceState(null, "", buildHref({ q }));
          }}
          placeholder="英単語・和訳で検索"
          className="h-11 rounded-2xl border-border/80 bg-card pl-9 pr-3"
          autoComplete="off"
          enterKeyHint="search"
          aria-label="単語を検索"
        />
      </div>

      <div role="group" aria-label="学習状況で絞り込み" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { id: "all", label: "すべて" },
            { id: "due", label: "復習待ち" },
            { id: "learned", label: "学習済み" },
          ] as const
        ).map(({ id, label }) => (
          <Link
            key={id}
            href={buildHref({ filter: id })}
            replace
            scroll={false}
            onClick={() => setLimit(PAGE_SIZE)}
            aria-current={filter === id ? "true" : undefined}
            className={cn(
              focusRingLink,
              "flex h-10 items-center justify-center rounded-lg text-sm font-semibold transition-colors",
              filter === id
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="min-w-0 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">場面</span>
          <select
            value={safeScene}
            onChange={(e) => {
              setLimit(PAGE_SIZE);
              router.replace(buildHref({ scene: e.target.value as typeof safeScene }), { scroll: false });
            }}
            className={cn(
              focusRingLink,
              "h-11 w-full rounded-xl border border-border/80 bg-card px-3 text-base text-foreground"
            )}
          >
            <option value="all">すべての場面</option>
            {SCENE_TAG_IDS.filter((id) => includeDaily || id !== "daily").map((id) => (
              <option key={id} value={id}>
                {SCENE_TAG_LABELS[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">品詞</span>
          <select
            value={safeCategory}
            onChange={(e) => {
              setLimit(PAGE_SIZE);
              router.replace(buildHref({ category: e.target.value as typeof safeCategory }), { scroll: false });
            }}
            className={cn(
              focusRingLink,
              "h-11 w-full rounded-xl border border-border/80 bg-card px-3 text-base text-foreground"
            )}
          >
            <option value="all">すべての品詞</option>
            {WORD_CATEGORY_IDS.filter((id) => id !== "other").map((id) => (
              <option key={id} value={id}>
                {WORD_CATEGORY_LABELS[id]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-xs text-muted-foreground tabular-nums" role="status">
        {loading ? "読み込み中…" : `${filtered.length} 単語`}
      </p>

      <Card className="rounded-2xl border border-border/80 bg-card py-1 shadow-sm">
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">読み込み中…</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              該当する単語がありません。
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {filtered.slice(0, limit).map((w) => (
                <li key={w.id}>
                  <Link
                    href={wordHref(w.id)}
                    className={cn(
                      focusRingLink,
                      "flex items-center gap-3 py-3.5 pr-1 transition-colors hover:bg-muted/40"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{w.term}</p>
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {w.meaningJa}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-xs font-normal">
                      {WORD_CATEGORY_LABELS[getWordCategoryId(w)]}
                    </Badge>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {!loading && filtered.length > limit ? (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full rounded-2xl"
          onClick={() => setLimit(limit + PAGE_SIZE)}
        >
          さらに表示（残り {filtered.length - limit}）
        </Button>
      ) : null}
    </Screen>
  );
}
