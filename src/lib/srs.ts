export type Rating = "again" | "hard" | "good" | "easy";

export type SrsState = {
  dueAt: number; // epoch ms
  intervalDays: number;
  ease: number; // 1.3..2.7
  reps: number;
  lapses: number;
  lastReviewedAt?: number;
};

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function initialSrsState(now = Date.now()): SrsState {
  return { dueAt: now, intervalDays: 0, ease: 2.2, reps: 0, lapses: 0 };
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function applyRating(state: SrsState, rating: Rating, now: number): SrsState {
  // シンプル版SM-2風（通勤学習の「短時間反復」に寄せて過剰に複雑化しない）
  const easeDelta =
    rating === "again" ? -0.2 : rating === "hard" ? -0.1 : rating === "easy" ? 0.1 : 0;
  const ease = clamp(state.ease + easeDelta, 1.3, 2.7);

  if (rating === "again") {
    return {
      ...state,
      ease,
      lastReviewedAt: now,
      lapses: state.lapses + 1,
      reps: 0,
      intervalDays: 0,
      dueAt: now + 5 * MINUTE_MS,
    };
  }

  const reps = state.reps + 1;
  let intervalDays: number;
  if (reps === 1) intervalDays = rating === "hard" ? 0.5 : 1;
  else if (reps === 2) intervalDays = rating === "hard" ? 2 : 3;
  else {
    intervalDays = Math.max(1, Math.round(state.intervalDays * ease));
    if (rating === "hard") intervalDays = Math.max(1, Math.floor(intervalDays * 0.8));
  }
  if (rating === "easy") {
    intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * 1.2));
  }

  return {
    ...state,
    ease,
    lastReviewedAt: now,
    reps,
    intervalDays,
    dueAt: now + intervalDays * DAY_MS,
  };
}

/**
 * 評価後の復習予定。保存と、回答画面の「次は◯日後」の表示で共用する。
 * まだ期限前の単語に正解しただけでは間隔を延ばさない
 * （ミックスで同じ日に何度も解くと、復習が何週間も先へ飛んでしまうため）。
 */
export function nextSrsState(
  prev: SrsState | undefined,
  rating: Rating,
  opts?: { compactSchedule?: boolean; now?: number }
): SrsState {
  const now = opts?.now ?? Date.now();
  const state = prev ?? initialSrsState(now);
  const beforeDue = state.intervalDays > 0 && state.dueAt > now;
  if (beforeDue && (rating === "good" || rating === "hard")) {
    return { ...state, lastReviewedAt: now };
  }
  const next = applyRating(state, rating, now);
  if (opts?.compactSchedule && next.intervalDays > 0) {
    const scaled = Math.max(0.25, next.intervalDays * 0.68);
    return { ...next, intervalDays: scaled, dueAt: now + scaled * DAY_MS };
  }
  return next;
}

/** 「5分後」「12時間後」「3日後」 */
export function formatDueIn(dueAt: number, now = Date.now()): string {
  const minutes = Math.max(1, Math.round((dueAt - now) / MINUTE_MS));
  if (minutes < 60) return `${minutes}分後`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}時間後`;
  return `${Math.round(hours / 24)}日後`;
}
