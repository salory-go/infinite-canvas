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
import { CARD_KINDS, vm, type CardKind, type Metrics, type VmOptions, type Work, type WorkConfig } from "@workbench/services/vm";
import { CardFields, Field } from "./components/card-fields";
import { PageShell } from "./components/page-shell";
import { useSort } from "./components/sort";

const ALL = "__all";
const NO_POST = "__none";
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
    const voiceNames = useMemo(() => new Map(options?.voices.map((v) => [v.id, v.title.replace(/（.*/, "")])), [options]);
    const filtered = (works ?? []).filter((w) => (series === ALL || w.series === series) && (!query || `${w.title}${w.slug}${w.line}`.includes(query)));
    const { sorted: shown, head } = useSort(filtered, {
        key: (w) => w.key, updated: (w) => w.updated, title: (w) => w.title, status: (w) => w.status, stage: (w) => w.stage.who, published: (w) => w.metrics?.published,
        plays: (w) => w.metrics?.plays, likes: (w) => w.metrics?.likes, comments: (w) => w.metrics?.comments,
        collects: (w) => w.metrics?.collects, shares: (w) => w.metrics?.shares,
    });
    const [pulling, setPulling] = useState(false);
    const pull = async (refresh: boolean) => {
        setPulling(true);
        try {
            const r = await vm("metrics-sync", { refresh });
            await load();
            toast.success(r.refresh?.skipped ? `已读 CreatorHub 里的数据（抖音同步：${r.refresh.reason}）` : "作品数据已更新", workbenchMessageOptions.success);
        } catch (e) { setError((e as Error).message); } finally { setPulling(false); }
    };

    return <PageShell>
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
            <Button variant="outline" disabled={pulling} onClick={() => void pull(true)}>{pulling ? "拉取中…" : "拉取抖音数据"}</Button>
            <Button asChild><Link to="/vm/new">立项</Link></Button>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!works ? <p className="text-sm text-muted-foreground">正在读项目…</p> : <Table>
            <TableHeader><TableRow>
                {head("key", "编号")}{head("title", "片名")}{head("status", "状态")}{head("stage", "阶段")}{head("updated", "更新")}
                <TableHead>方向 / 文案 / 画风 / 路线</TableHead><TableHead>角色</TableHead>
                {head("published", "发布")}{head("plays", "播放", "text-right")}{head("likes", "赞", "text-right")}{head("comments", "评", "text-right")}{head("collects", "藏", "text-right")}{head("shares", "转", "text-right")}
                <TableHead className="text-right">操作</TableHead>
            </TableRow></TableHeader>
            <TableBody>{shown.map((w) => <TableRow key={w.key}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{w.series} {w.no}</TableCell>
                <TableCell className="max-w-56"><div className="truncate font-medium" title={w.title}>{w.title}</div><div className="truncate text-xs text-muted-foreground" title={w.line}>{w.line}</div></TableCell>
                <TableCell className="max-w-44 truncate text-xs" title={w.status}>{w.status}{w.model ? <Badge variant="outline" className="ml-1">{w.model}</Badge> : null}</TableCell>
                <TableCell className="whitespace-nowrap text-xs" title={w.stage.next}>{w.stage.who ? <>{w.stage.stage}<Badge variant={w.stage.who === "agent" ? "outline" : "default"} className="ml-1">{w.stage.who === "agent" ? "agent 推进" : w.stage.who === "用户" ? "等你" : "agent 做完等你"}</Badge></> : <span className="text-muted-foreground">{w.stage.stage}</span>}</TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{w.updated.slice(5)}</TableCell>
                <TableCell className="text-xs">{CARD_KINDS.map((k) => titles.get(`${k}:${w.cards[k]}`) ?? (w.cards[k] || "—")).join(" / ")}</TableCell>
                <TableCell className="text-xs">{w.characters.map((c) => (characterNames.get(c.id) ?? c.id) + (c.voice ? ` · ${voiceNames.get(c.voice) ?? c.voice}` : "")).join("、") || "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{w.metrics ? <a className="underline-offset-2 hover:underline" href={w.metrics.url} target="_blank" rel="noreferrer">{w.metrics.published.slice(5)}</a> : "—"}</TableCell>
                {(["plays", "likes", "comments", "collects", "shares"] as const).map((k) => <TableCell key={k} className="text-right text-xs tabular-nums">{w.metrics ? w.metrics[k] : "—"}</TableCell>)}
                <TableCell className="whitespace-nowrap text-right">
                    {w.canvasId ? <Button size="sm" variant="ghost" asChild><Link to={`/canvas/${w.canvasId}`}>画布</Link></Button> : <span className="px-3 text-xs text-muted-foreground">无画布</span>}
                    <Button size="sm" variant="outline" onClick={() => setEditing(w)}>改配置</Button>
                </TableCell>
            </TableRow>)}</TableBody>
        </Table>}
        {editing && options ? <EditDialog work={editing} options={options} onClose={() => setEditing(undefined)}
            onSaved={(w) => { setWorks((list) => list?.map((item) => item.key === w.key ? { ...w, canvasId: item.canvasId } : item)); setEditing(undefined); void load(); }} /> : null}
    </PageShell>;
}

function EditDialog({ work, options, onClose, onSaved }: { work: Work; options: VmOptions; onClose: () => void; onSaved: (w: Work) => void }) {
    const [draft, setDraft] = useState<Draft>({ ...work.cards, characters: work.characters, model: work.model, status: work.status, line: work.line });
    const [touched, setTouched] = useState<Set<CardKind>>(new Set());
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
    const [posts, setPosts] = useState<(Metrics & { desc: string; work: string | null })[]>();
    const [post, setPost] = useState(work.metrics?.item_id ?? NO_POST);
    const [postError, setPostError] = useState("");
    useEffect(() => { vm("metrics-posts").then(setPosts, (e: Error) => setPostError(e.message)); }, []);
    const save = async () => {
        // 只送改了的：没变的卡行（可能带人手写的备注）后端一字不动
        const cards = Object.fromEntries(CARD_KINDS.filter((k) => draft[k] !== work.cards[k]).map((k) => [k, draft[k]]));
        const body = {
            key: work.key,
            ...(Object.keys(cards).length ? { cards } : {}),
            ...(JSON.stringify(draft.characters) !== JSON.stringify(work.characters) ? { characters: draft.characters } : {}),
            ...(work.ai_video && draft.model !== work.model ? { model: draft.model } : {}),
            ...(draft.status !== work.status ? { status: draft.status } : {}),
            ...(draft.line !== work.line ? { line: draft.line } : {}),
        };
        setBusy(true);
        try {
            if (post !== (work.metrics?.item_id ?? NO_POST)) {
                if (post === NO_POST) await vm("metrics-unlink", { key: work.key });
                else await vm("metrics-link", { key: work.key, item_id: post });
            }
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
                <Field label="抖音作品" hint={postError || "从 CreatorHub 里已有的账号作品选；关联后会拉播放等数据，并把清单标成已发布"}>
                    <Select value={post} onValueChange={setPost}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NO_POST}>未关联</SelectItem>
                            {posts?.filter((p) => !p.work || p.work === work.key).map((p) => <SelectItem key={p.item_id} value={p.item_id}>{p.published.slice(5)} · {p.desc} · {p.plays} 播放</SelectItem>)}
                        </SelectContent>
                    </Select>
                </Field>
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
