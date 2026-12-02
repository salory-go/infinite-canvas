import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { TableHead } from "@infinite-canvas/plugin-sdk/ui/table";

type Value = string | number | undefined;
const collator = new Intl.Collator("zh-CN", { numeric: true });

/** 列表排序：点表头依次升序、降序、还原；空值永远排最后。getters 给每个可排序的列取值。 */
export function useSort<T>(rows: T[], getters: Record<string, (row: T) => Value>) {
    const [sort, setSort] = useState<{ key: string; desc: boolean }>();
    const get = sort && getters[sort.key];
    const sorted = !sort || !get ? rows : [...rows].sort((a, b) => {
        const [x, y] = [get(a), get(b)];
        if (x === undefined || x === "") return y === undefined || y === "" ? 0 : 1;
        if (y === undefined || y === "") return -1;
        const order = typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
        return sort.desc ? -order : order;
    });
    const toggle = (key: string) => setSort(!sort || sort.key !== key ? { key, desc: false } : sort.desc ? undefined : { key, desc: true });
    const head = (key: string, label: ReactNode, className?: string) => <SortHead key={key} label={label} className={className}
        state={sort?.key === key ? (sort.desc ? "desc" : "asc") : undefined} onClick={() => toggle(key)} />;
    return { sorted, head };
}

function SortHead({ label, state, className, onClick }: { label: ReactNode; state?: "asc" | "desc"; className?: string; onClick: () => void }) {
    const Icon = state === "asc" ? ArrowUp : state === "desc" ? ArrowDown : ArrowUpDown;
    return <TableHead className={className} aria-sort={state === "asc" ? "ascending" : state === "desc" ? "descending" : "none"}>
        <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground" onClick={onClick}>
            {label}<Icon className={`size-3 ${state ? "" : "opacity-40"}`} aria-hidden="true" />
        </button>
    </TableHead>;
}
