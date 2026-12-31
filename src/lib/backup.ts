import { del } from "idb-keyval";
import { getProgress, type WordProgress } from "@/lib/progress";
import { getPreferences, setPreferences, type AppPreferences } from "@/lib/preferences";
import { setStored } from "@/lib/storage";
import {
  getActivityBuckets,
  replaceActivityBuckets,
  type ActivityBuckets,
} from "@/lib/activity";
import {
  getMistakes,
  replaceMistakes,
  type MistakeEntry,
} from "@/lib/mistakes";

/** 進捗・設定・アクティビティ・セッション中断（各モジュールと同一文字列） */
const CLEAR_KEYS = [
  "vocaboost.progress.v1",
  "vocaboost.prefs.v1",
  "vocaboost.activity.v1",
  "vocaboost.mistakes.v1",
  "vocaboost.retry-queue.v1",
  "vocaboost.study-setup.v1",
  "vocaboost.session.checkpoint.v1",
] as const;

/** 学習データを端末から削除（バックアップ未作成の場合は取り戻せません） */
export async function clearAllLocalData(): Promise<void> {
  await Promise.all(CLEAR_KEYS.map((k) => del(k)));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("vocaboost:prefs-updated"));
  }
}

export type BackupPayload = {
  version: 1;
  exportedAt: string;
  progress: WordProgress;
  preferences: AppPreferences;
  /** 任意（旧バックアップには無い） */
  mistakes?: MistakeEntry[];
  /** 任意（学習記録・連続日数。旧バックアップには無い） */
  activity?: ActivityBuckets;
};

/** progress.ts と同一（バックアップ検証用） */
const PROGRESS_KEY = "vocaboost.progress.v1";

export async function exportBackup(): Promise<string> {
  const [progress, preferences, mistakes, activity] = await Promise.all([
    getProgress(),
    getPreferences(),
    getMistakes(),
    getActivityBuckets(),
  ]);
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
    preferences,
    mistakes,
    activity,
  };
  return JSON.stringify(payload, null, 2);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** ファイルの中身を確かめるだけで、まだ書き込まない */
export function parseBackup(json: string): BackupPayload {
  const data = JSON.parse(json) as BackupPayload | null;
  if (!data || data.version !== 1 || !isRecord(data.progress)) {
    throw new Error("対応していない形式です");
  }
  return data;
}

/** いまの学習データをバックアップの内容で置き換える */
export async function restoreBackup(data: BackupPayload): Promise<{ wordCount: number }> {
  await setStored(PROGRESS_KEY, data.progress);
  if (data.preferences) {
    await setPreferences(data.preferences);
  }
  if (Array.isArray(data.mistakes)) {
    await replaceMistakes(data.mistakes);
  }
  if (isRecord(data.activity)) {
    await replaceActivityBuckets(data.activity as ActivityBuckets);
  }
  return { wordCount: Object.keys(data.progress).length };
}
