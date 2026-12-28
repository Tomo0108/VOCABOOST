import { getAllWords, getWordById, type ToeicWord } from "@/lib/vocab";
import { getProgress, selectDueWords, type WordProgress } from "@/lib/progress";
import { getPreferences, type AppPreferences } from "@/lib/preferences";
import { orderSessionCandidates } from "@/lib/session-order";
import { randomSeed, shuffleRandom, shuffleWithSeed } from "@/lib/shuffle";
import { getRetryQueue, getTodaysMistakeWordIds } from "@/lib/mistakes";
import {
  getSessionCheckpoint,
  stripResumeParam,
  type StoredAnswer,
} from "@/lib/session-checkpoint";
import {
  filterWordsByDifficulty,
  filterWordsByTrack,
  type WordDifficulty,
} from "@/lib/word-meta";

const MODES = ["new", "mix", "review", "mistakes", "retry"] as const;
export type SessionMode = (typeof MODES)[number];

export type SessionParams = {
  mode: SessionMode;
  n: number;
  offset: number;
  seed: string | null;
  /** URL の `diff`（`diff=1,3` など）。無指定は null（設定に従う） */
  levels: WordDifficulty[] | null;
  direction: "en-ja" | "ja-en";
  resume: boolean;
};

export type LoadedSession = {
  words: ToeicWord[];
  idx: number;
  answers: StoredAnswer[];
  baseCount: number;
  prefs: AppPreferences;
  progress: WordProgress;
  levels: WordDifficulty[];
  /** 新規・ミックスの出題対象数 */
  poolSize: number;
  mixSeed: string | null;
};

function intParam(raw: string | null, fallback: number, min: number, max: number): number {
  const n = raw === null || raw.trim() === "" ? NaN : Math.floor(Number(raw));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

export function parseSessionParams(sp: URLSearchParams): SessionParams {
  const mode = MODES.find((m) => m === sp.get("mode")) ?? "mix";
  const levels = ([1, 2, 3] as const).filter((d) =>
    (sp.get("diff") ?? "").split(/[,+\s]/).includes(String(d))
  );
  return {
    mode,
    n: intParam(sp.get("n"), 10, 1, 50),
    offset: intParam(sp.get("offset"), 0, 0, 100_000),
    seed: sp.get("seed"),
    levels: levels.length > 0 ? levels : null,
    direction: sp.get("dir") === "ja-en" ? "ja-en" : "en-ja",
    resume: sp.get("resume") === "1",
  };
}

function toWords(ids: string[]): ToeicWord[] {
  return ids.map(getWordById).filter((w): w is ToeicWord => Boolean(w));
}

export async function loadSession(
  params: SessionParams,
  search: string,
  allowResume: boolean
): Promise<LoadedSession> {
  const [prefs, progress] = await Promise.all([getPreferences(), getProgress()]);
  const levels = params.levels ?? prefs.difficultyLevels;
  const pool = filterWordsByDifficulty(
    filterWordsByTrack(getAllWords(), prefs.includeDailyVocab),
    levels
  );
  const base = { prefs, progress, levels, poolSize: pool.length };

  if (allowResume) {
    const cp = await getSessionCheckpoint();
    if (cp && cp.search === stripResumeParam(search) && cp.idx < cp.wordIds.length) {
      const words = toWords(cp.wordIds);
      if (words.length === cp.wordIds.length) {
        return {
          ...base,
          words,
          idx: cp.idx,
          answers: cp.answers ?? [],
          baseCount: cp.baseCount ?? new Set(cp.wordIds).size,
          mixSeed: cp.mixSeed ?? params.seed,
        };
      }
    }
  }

  let picked: ToeicWord[];
  let mixSeed: string | null = null;
  switch (params.mode) {
    // 間違い直しは難易度の設定に関係なく、間違えた語をそのまま出す
    case "mistakes":
      picked = toWords(await getTodaysMistakeWordIds()).slice(0, params.n);
      break;
    case "retry":
      picked = toWords(await getRetryQueue());
      break;
    case "review":
      picked = selectDueWords(progress, prefs, levels).slice(0, params.n);
      break;
    case "new":
      picked = shuffleRandom(pool.filter((w) => !progress[w.id])).slice(0, params.n);
      break;
    case "mix":
      mixSeed = params.seed ?? randomSeed();
      picked = shuffleWithSeed(pool, mixSeed).slice(params.offset, params.offset + params.n);
      break;
  }
  const words = orderSessionCandidates(picked, progress);
  return { ...base, words, idx: 0, answers: [], baseCount: words.length, mixSeed };
}

/** 学習画面をブラウザで再読み込みしたとき（1回だけ true。新しいセットの開始とは区別する） */
let reloadChecked = false;
export function consumeReloadOfThisSession(search: string): boolean {
  if (reloadChecked) return false;
  reloadChecked = true;
  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  if (nav?.type !== "reload") return false;
  const url = new URL(nav.name);
  return url.pathname === window.location.pathname && url.search === search;
}
