/** このタブでアプリ内の画面遷移があったか（「戻る」で外部サイトへ出ないための判定） */
let lastPathname: string | null = null;
let moved = false;

export function notePathname(pathname: string): void {
  if (lastPathname !== null && lastPathname !== pathname) moved = true;
  lastPathname = pathname;
}

export function hasInAppHistory(): boolean {
  return moved;
}
