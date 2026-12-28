import type { ToeicWord } from "@/lib/vocab";
import { shuffleRandom } from "@/lib/shuffle";
import { quizChoiceMeaningJa } from "@/lib/quiz-meaning";

export type QuizDirection = "en-ja" | "ja-en";

/** 選択肢。正誤は文字列ではなく単語 ID で判定する */
export type QuizOption = { wordId: string; label: string };

export function meaningLabel(w: ToeicWord): string {
  return quizChoiceMeaningJa(w.meaningJa.trim() || "—");
}

function senses(w: ToeicWord): string[] {
  return w.meaningJa
    .replace(/（[^）]*）|\([^)]*\)|[〜～]/g, "")
    .split(/[、，,;；・／/]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 同じ意味を持つ単語か（「許可する」の authorize と permit など、どちらも正解になる組） */
function sharesMeaning(a: string[], b: string[]): boolean {
  return a.some((x) =>
    b.some(
      (y) =>
        x === y ||
        (Math.min(x.length, y.length) >= 2 && (x.includes(y) || y.includes(x)))
    )
  );
}

/**
 * 正解1＋誤答3。誤答は同じ品詞から優先して選び（品詞だけで答えが分かるのを防ぐ）、
 * 正解と意味が重なる単語は除く。
 */
export function buildQuizOptions(
  current: ToeicWord,
  pool: ToeicWord[],
  direction: QuizDirection
): QuizOption[] {
  const labelOf = (w: ToeicWord) =>
    direction === "ja-en" ? w.term.trim() : meaningLabel(w);
  const currentSenses = senses(current);
  const shuffled = shuffleRandom(pool);
  const candidates = [
    ...shuffled.filter((w) => w.partOfSpeech === current.partOfSpeech),
    ...shuffled.filter((w) => w.partOfSpeech !== current.partOfSpeech),
  ];

  const options: QuizOption[] = [{ wordId: current.id, label: labelOf(current) }];
  for (const w of candidates) {
    if (options.length >= 4) break;
    if (w.id === current.id || sharesMeaning(currentSenses, senses(w))) continue;
    const label = labelOf(w);
    if (options.some((o) => o.label.toLowerCase() === label.toLowerCase())) continue;
    options.push({ wordId: w.id, label });
  }
  return shuffleRandom(options);
}
