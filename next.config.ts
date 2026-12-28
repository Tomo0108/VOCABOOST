import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** 開発時の画面隅インジケーターを消す（`nextjs-portal` 本体はエラー表示用に残る） */
  devIndicators: false,
};

export default nextConfig;
