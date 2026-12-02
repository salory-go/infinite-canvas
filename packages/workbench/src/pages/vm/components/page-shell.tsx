import type { ReactNode } from "react";

/** videomake 各页的外壳：点状背景、宽度同资产页（1600），表格不再横向滚动；表单页传 narrow 收窄。 */
export function PageShell({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
    return <main className="h-full overflow-y-auto bg-background bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] px-6 py-6 text-foreground [background-size:16px_16px] dark:bg-[radial-gradient(rgba(245,245,244,.14)_1px,transparent_1px)]">
        <div className={`mx-auto w-full space-y-4 ${narrow ? "max-w-4xl" : "max-w-[1600px]"}`}>{children}</div>
    </main>;
}
