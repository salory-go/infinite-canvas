import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@infinite-canvas/plugin-sdk/ui/badge";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@infinite-canvas/plugin-sdk/ui/table";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { CARD_KINDS, vm, type CardKind, type VmOptions, type Work, type WorkConfig } from "@workbench/services/vm";
import { CardFields, Field } from "./components/card-fields";

const ALL = "__all";
type Draft = WorkConfig & { status: string; line: string };

/** videomake：项目列表。每条片子的配置（四张卡、角色、模型、状态），可跳画布、改配置；立项进表单页。 */
export default function VmWorksPage() {
    const [works, setWorks] = useState<Work[]>();
    const [options, setOptions] = useState<VmOptions>();
    const [error, setError] = useState("");
    const [series, setSeries] = useState(ALL);
    const [query, setQuery] = useState("");
    const [editing, setEditing] = useState<Work>();

    const load = () => Promise.all([vm("works-list"), vm("options")]).then(([w, o]) => { setWorks(w); setOptions(o); }, (e: Error) => setError(e.message));
    useEffect(() => { void load(); }, []);
    const titles = useMemo(() => new Map(options ? CARD_KINDS.flatMap((k) => options.cards[k].map((c) => [`${k}:${c.id}`, c.title] as const)) : []), [options]);
    const characterNames = useMemo(() => new Map(options?.characters.map((c) => [c.id, c.title])), [options]);
    const shown = (works ?? []).filter((w) => (series === ALL || w.series === series) && (!query || `${w.title}${w.slug}${w.line}`.includes(query)));

    return <div className="h-full overflow-y-auto"><div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-auto text-xl font-medium">项目</h1>
            <Input className="w-48" placeholder="搜片名" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select value={series} onValueChange={setSeries}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL}>全部系列</SelectItem>
                    {options?.series.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
            </Select>
            <Button asChild><Link to="/vm/new">立项</Link></Button>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!works ? <p className="text-sm text-muted-foreground">正在读项目…</p> : <Table>
            <TableHeader><TableRow>
                <TableHead>编号</TableHead><TableHead>片名</TableHead><TableHead>状态</TableHead>
                <TableHead>方向 / 文案 / 画风 / 路线</TableHead><TableHead>角色</TableHead><TableHead className="text-right">操作</TableHead>
            </TableRow></TableHeader>
            <TableBody>{shown.map((w) => <TableRow key={w.key}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{w.series} {w.no}</TableCell>
                <TableCell className="max-w-72"><div className="truncate font-medium" title={w.title}>{w.title}</div><div className="truncate text-xs text-muted-foreground" title={w.line}>{w.line}</div></TableCell>
                <TableCell className="whitespace-nowrap">{w.status}{w.model ? <Badge variant="outline" className="ml-1">{w.model}</Badge> : null}</TableCell>
                <TableCell className="text-xs">{CARD_KINDS.map((k) => titles.get(`${k}:${w.cards[k]}`) ?? (w.cards[k] || "—")).join(" / ")}</TableCell>
                <TableCell className="text-xs">{w.characters.map((c) => characterNames.get(c) ?? c).join("、") || "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-right">
                    {w.canvasId ? <Button size="sm" variant="ghost" asChild><Link to={`/canvas/${w.canvasId}`}>画布</Link></Button> : <span className="px-3 text-xs text-muted-foreground">无画布</span>}
                    <Button size="sm" variant="outline" onClick={() => setEditing(w)}>改配置</Button>
                </TableCell>
            </TableRow>)}</TableBody>
        </Table>}
        {editing && options ? <EditDialog work={editing} options={options} onClose={() => setEditing(undefined)}
            onSaved={(w) => { setWorks((list) => list?.map((item) => item.key === w.key ? { ...w, canvasId: item.canvasId } : item)); setEditing(undefined); }} /> : null}
    </div></div>;
}

function EditDialog({ work, options, onClose, onSaved }: { work: Work; options: VmOptions; onClose: () => void; onSaved: (w: Work) => void }) {
    const [draft, setDraft] = useState<Draft>({ ...work.cards, characters: work.characters, model: work.model, status: work.status, line: work.line });
    const [touched, setTouched] = useState<Set<CardKind>>(new Set());
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
    const save = async () => {
        // 只送改了的：没变的卡行（可能带人手写的备注）后端一字不动
        const cards = Object.fromEntries(CARD_KINDS.filter((k) => draft[k] !== work.cards[k]).map((k) => [k, draft[k]]));
        const body = {
            key: work.key,
            ...(Object.keys(cards).length ? { cards } : {}),
            ...(draft.characters.join() !== work.characters.join() ? { characters: draft.characters } : {}),
            ...(work.ai_video && draft.model !== work.model ? { model: draft.model } : {}),
            ...(draft.status !== work.status ? { status: draft.status } : {}),
            ...(draft.line !== work.line ? { line: draft.line } : {}),
        };
        setBusy(true);
        try {
            onSaved(await vm("work-update", body));
            toast.success("配置已写回仓库", workbenchMessageOptions.success);
        } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };
    return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader><DialogTitle>{work.series} {work.no}《{work.title}》</DialogTitle></DialogHeader>
            <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="状态"><Input value={draft.status} onChange={(e) => set({ status: e.target.value })} /></Field>
                    <Field label="一句话"><Input value={draft.line} onChange={(e) => set({ line: e.target.value })} /></Field>
                </div>
                <CardFields options={options} value={draft} touched={touched}
                    onChange={set} onTouch={(k) => setTouched((t) => new Set(t).add(k))} />
                <p className="text-xs text-muted-foreground">只改有变化的卡行；写回 立题.md 的卡/角色节、作品清单这一行{work.ai_video ? "、film.json 的模型" : ""}。画布上的立题卡下次同步时更新。</p>
                {error ? <p role="alert" className="whitespace-pre-wrap text-sm text-destructive">{error}</p> : null}
            </div>
            <DialogFooter>
                <Button variant="ghost" onClick={onClose}>取消</Button>
                <Button disabled={busy} onClick={() => void save()}>{busy ? "保存中…" : "保存"}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
