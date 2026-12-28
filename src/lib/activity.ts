import { getStored, setStored } from "@/lib/storage";

const KEY = "vocaboost.activity.v1";

export type ActivityBuckets = Record<string, number>;

type StoredActivity = {
  buckets: ActivityBuckets;
};

const DEFAULTS: StoredActivity = { buckets: {} };

function hourKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  return `${y}-${m}-${day}T${h}`;
}

function parseHourKey(key: string): number | null {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const h = Number(m[4]);
  const dt = new Date(y, mo, d, h, 0, 0, 0);
  const t = dt.getTime();
  return Number.isFinite(t) ? t : null;
}

export async function getActivityBuckets(): Promise<ActivityBuckets> {
  const raw = await getStored<StoredActivity>(KEY, DEFAULTS);
  return raw?.buckets ?? {};
}

export async function replaceActivityBuckets(buckets: ActivityBuckets): Promise<void> {
  await setStored(KEY, { buckets });
}

/** その日（ローカル日付）に解いた問題数の合計 */
export function sumSolvedOnDay(
  buckets: ActivityBuckets,
  day: Date
): number {
  const y = day.getFullYear();
  const mo = String(day.getMonth() + 1).padStart(2, "0");
  const d = String(day.getDate()).padStart(2, "0");
  let s = 0;
  for (let h = 0; h < 24; h++) {
    const hh = String(h).padStart(2, "0");
    const key = `${y}-${mo}-${d}T${hh}`;
    s += buckets[key] ?? 0;
  }
  return s;
}

function startOfLocalDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * ローカル日付で、少なくとも1問解いた日が途切れるまでさかのぼった連続日数。
 * 当日未記録の場合は前日から数え始め（当日ゼロで途切れ扱いにしない）。
 */
export function getLearningStreakDays(
  buckets: ActivityBuckets,
  now = new Date()
): number {
  let cursor = startOfLocalDay(now);
  if (sumSolvedOnDay(buckets, cursor) === 0) {
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  for (;;) {
    if (sumSolvedOnDay(buckets, cursor) > 0) {
      streak += 1;
      cursor = new Date(cursor);
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export async function recordSolved(count = 1, now = new Date()): Promise<void> {
  if (!Number.isFinite(count) || count <= 0) return;
  const key = hourKey(now);
  const cur = await getStored<StoredActivity>(KEY, DEFAULTS);
  const buckets = { ...(cur?.buckets ?? {}) };
  buckets[key] = (buckets[key] ?? 0) + count;

  // Keep last ~400 days to be safe.
  const cutoff = now.getTime() - 400 * 24 * 60 * 60 * 1000;
  for (const k of Object.keys(buckets)) {
    const t = parseHourKey(k);
    if (t != null && t < cutoff) delete buckets[k];
  }

  await setStored(KEY, { buckets });
}

