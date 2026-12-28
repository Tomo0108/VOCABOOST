"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getStored, setStored } from "@/lib/storage";
import { cn, focusRingLink } from "@/lib/utils";

/** backup.ts の消去対象と同一文字列 */
const KEY = "vocaboost.study-setup.v1";

const MODES = [
  { value: "new", label: "新規", note: "まだ学習していない単語だけを出します。" },
  { value: "mix", label: "ミックス", note: "学習済みと未学習を混ぜて出します。" },
] as const;
const DIRECTIONS = [
  { value: "en-ja", label: "英→和" },
  { value: "ja-en", label: "和→英" },
] as const;
const COUNTS = [5, 10, 15, 20].map((n) => ({ value: n, label: String(n) }));

type Setup = {
  mode: (typeof MODES)[number]["value"];
  direction: (typeof DIRECTIONS)[number]["value"];
  count: number;
};
const DEFAULT_SETUP: Setup = { mode: "new", direction: "en-ja", count: 10 };

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div
        role="group"
        aria-label={label}
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              focusRingLink,
              "h-11 rounded-lg text-sm font-semibold tabular-nums transition-colors",
              value === o.value
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 出題内容を選んで始める。前回の選択を覚えておく */
export function StudySetup() {
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);

  useEffect(() => {
    let cancelled = false;
    void getStored<Partial<Setup>>(KEY, {})
      .then((s) => {
        if (cancelled) return;
        setSetup({
          mode: MODES.find((m) => m.value === s.mode)?.value ?? DEFAULT_SETUP.mode,
          direction:
            DIRECTIONS.find((d) => d.value === s.direction)?.value ?? DEFAULT_SETUP.direction,
          count: COUNTS.find((c) => c.value === s.count)?.value ?? DEFAULT_SETUP.count,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (patch: Partial<Setup>) => {
    const next = { ...setup, ...patch };
    setSetup(next);
    void setStored(KEY, next).catch(() => {});
  };

  const href = `/study/session?mode=${setup.mode}&n=${setup.count}${
    setup.direction === "ja-en" ? "&dir=ja-en" : ""
  }`;

  return (
    <div className="space-y-4">
      <div>
        <Choice
          label="出題する単語"
          options={MODES}
          value={setup.mode}
          onChange={(mode) => update({ mode })}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          {MODES.find((m) => m.value === setup.mode)?.note}
        </p>
      </div>
      <Choice
        label="問題の形式"
        options={DIRECTIONS}
        value={setup.direction}
        onChange={(direction) => update({ direction })}
      />
      <Choice
        label="単語数"
        options={COUNTS}
        value={setup.count}
        onChange={(count) => update({ count })}
      />
      <Link
        href={href}
        className={cn(
          buttonVariants(),
          focusRingLink,
          "h-13 w-full rounded-2xl text-base font-semibold"
        )}
      >
        {setup.count}単語を始める
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
