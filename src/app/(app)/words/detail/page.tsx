import { Suspense } from "react";
import WordDetailClient from "./word-detail-client";

/**
 * 単語詳細。1つの静的ページで全単語を表示する（オフラインでも開けるように、
 * 単語ごとのサーバー描画はしない）。
 */
export default function WordDetailPage() {
  return (
    <Suspense>
      <WordDetailClient />
    </Suspense>
  );
}
