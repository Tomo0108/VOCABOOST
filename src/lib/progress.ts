import { getStored, setStored } from "@/lib/storage";
import { nextSrsState, type Rating, type SrsState } from "@/lib/srs";
import { getAllWords, getWordById, type ToeicWord } from "@/lib/vocab";
import {
  filterWordsByDifficulty,
  filterWordsByTrack,
  type WordDifficulty,
} from "@/lib/word-meta";
import { getPreferences, type AppPreferences } from "@/lib/preferences";

export type WordProgress = Record<string, SrsState>;

const KEY = "vocaboost.progress.v1";

export async function getProgress(): Promise<WordProgress> {
  return await getStored<WordProgress>(KEY, {});
}

/**
 * いま復習できる単語（期限の古い順）。
 * ホーム・復習ページの件数と、実際の出題がずれないように必ずここを通す。
 */
export function selectDueWords(
  progress: WordProgress,
  prefs: Pick<AppPreferences, "includeDailyVocab" | "difficultyLevels">,
  levels: readonly WordDifficulty[] = prefs.difficultyLevels,
  now = Date.now()
): ToeicWord[] {
  const due = Object.entries(progress)
    .filter(([, s]) => (s?.dueAt ?? 0) <= now)
    .sort((a, b) => (a[1].dueAt ?? 0) - (b[1].dueAt ?? 0))
    .map(([id]) => getWordById(id))
    .filter((w): w is ToeicWord => Boolean(w));
  return filterWordsByDifficulty(filterWordsByTrack(due, prefs.includeDailyVocab), levels);
}

/** ホームなど用の集計（クライアント側ストレージ前提） */
export async function getHomeStats() {
  const [progress, prefs] = await Promise.all([getProgress(), getPreferences()]);
  const trackWords = filterWordsByTrack(getAllWords(), prefs.includeDailyVocab);
  return {
    dueCount: selectDueWords(progress, prefs).length,
    touchedCount: trackWords.filter((w) => progress[w.id]).length,
    listWordCount: trackWords.length,
  };
}

export async function rateWord(
  wordId: string,
  rating: Rating,
  opts?: { compactSchedule?: boolean }
): Promise<SrsState> {
  const progress = await getProgress();
  const next = nextSrsState(progress[wordId], rating, opts);
  await setStored(KEY, { ...progress, [wordId]: next });
  return next;
}
