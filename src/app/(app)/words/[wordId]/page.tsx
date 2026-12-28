import { notFound, redirect } from "next/navigation";
import { getWordById } from "@/lib/vocab";
import { wordHref } from "@/lib/word-meta";

/** 以前の URL（/words/単語ID）からの転送 */
export default async function LegacyWordPage({
  params,
}: {
  params: Promise<{ wordId: string }>;
}) {
  const { wordId } = await params;
  const word = getWordById(decodeURIComponent(wordId));
  if (!word) notFound();
  redirect(wordHref(word.id));
}
