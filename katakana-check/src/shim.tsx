import type { ReactNode } from "react";
// 元アプリのホスト環境用コンポーネントの静的版置き換え。
export function SafeAreaTopScrim({ backgroundColor }: { backgroundColor?: string }) {
  return <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-40 print:hidden"
    style={{ height: "env(safe-area-inset-top, 0px)", backgroundColor }} />;
}
function OneScreenRoot({ children, maxWidth, className = "" }:
  { children: ReactNode; maxWidth?: string; className?: string }) {
  return <div className={`mx-auto flex h-full min-h-0 w-full flex-col ${className}`}
    style={maxWidth ? { maxWidth } : undefined}>{children}</div>;
}
function Fill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`min-h-0 flex-1 ${className}`}>{children}</div>;
}
export const OneScreen = Object.assign(OneScreenRoot, { Fill });
