import { del } from "idb-keyval";
import { getStored, setStored } from "@/lib/storage";
import type { QuizDirection } from "@/lib/quiz-options";

export const SESSION_CHECKPOINT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const KEY = "vocaboost.session.checkpoint.v1";

/** 途中の回答（再開後も結果画面に全問を出すために保存する） */
export type StoredAnswer = {
  wordId: string;
  wasCorrect: boolean;
  pickedWordId: string;
  direction: QuizDirection;
};

export type SessionCheckpoint = {
  pathname: string;
  /** 先頭 `?` を含むクエリ（`resume` は含めない） */
  search: string;
  /** 現在語のインデックス（0 始まり） */
  idx: number;
  /** 出題順（間違えて再出題された語は重複して入る） */
  wordIds: string[];
  updatedAt: number;
  /** 再出題を除いた元の語数（旧データには無い） */
  baseCount?: number;
  /** ミックスの並び（続きの10単語を同じ並びから出すため） */
  mixSeed?: string | null;
  answers?: StoredAnswer[];
};

export async function getSessionCheckpoint(): Promise<SessionCheckpoint | null> {
  const cp = await getStored<SessionCheckpoint | null>(KEY, null);
  if (!cp || !Array.isArray(cp.wordIds) || cp.wordIds.length === 0) return null;
  if (Date.now() - cp.updatedAt > SESSION_CHECKPOINT_MAX_AGE_MS) return null;
  return cp;
}

export async function saveSessionCheckpoint(
  cp: Omit<SessionCheckpoint, "updatedAt">
): Promise<void> {
  await setStored(KEY, { ...cp, updatedAt: Date.now() });
}

export async function clearSessionCheckpoint(): Promise<void> {
  await del(KEY);
}

/** クエリから `resume` を除く（保存・照合用） */
export function stripResumeParam(search: string): string {
  const p = new URLSearchParams(search);
  p.delete("resume");
  const q = p.toString();
  return q ? `?${q}` : "";
}

export function resumeHref(cp: SessionCheckpoint): string {
  const p = new URLSearchParams(cp.search);
  p.set("resume", "1");
  return `${cp.pathname}?${p.toString()}`;
}
