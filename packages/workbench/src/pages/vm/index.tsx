import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Label } from "@infinite-canvas/plugin-sdk/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Switch } from "@infinite-canvas/plugin-sdk/ui/switch";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { AI_VIDEO, CARD_LABELS, missing, vm, type CardKind, type CreateInput, type VmOptions } from "./vm-api";

const MANUAL_TOPIC = "__manual";
const NEW_SERIES = "__new";
const empty: CreateInput = { series: "", slug: "", title: "", horizontal: false, direction: "", voice: "", style: "", pipeline: "", characters: [] };

/** videomake：立项页。选题、系列、四张卡、角色、制作路线，提交后起片子目录并建好画布。 */
export default function VmNewPage() {
    const [options, setOptions] = useState<VmOptions>();
    const [loadError, setLoadError] = useState("");
    const [form, setForm] = useState<CreateInput>(empty);
    const [newSeries, setNewSeries] = useState(false);
    const [touched, setTouched] = useState<Set<CardKind>>(new Set());
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState<{ work: string; canvasId?: string }>();

    const load = () => vm<VmOptions>("options").then(setOptions, (e: Error) => setLoadError(e.message));
    useEffect(() => { void load(); }, []);
    if (loadError) return <Page><p className="text-sm text-destructive">读立项选项失败：{loadError}</p></Page>;
    if (!options) return <Page><p className="text-sm text-muted-foreground">正在读选题、卡片和角色…</p></Page>;

    const set = (patch: Partial<CreateInput>) => setForm((f) => ({ ...f, ...patch }));
    const direction = options.cards.direction.find((c) => c.id === form.direction);
    const aiVideo = form.pipeline === AI_VIDEO;
    const pickDirection = (id: string) => {
        const defaults = options.cards.direction.find((c) => c.id === id)?.defaults ?? {};
        // 手动改过的卡不被新方向的默认搭配覆盖
        setForm((f) => ({ ...f, direction: id, ...Object.fromEntries(Object.entries(defaults).filter(([k]) => !touched.has(k as CardKind))) }));
    };
    const pickCard = (kind: CardKind, id: string) => {
        setTouched((t) => new Set(t).add(kind));
        set({ [kind]: id });
    };
    const pickTopic = (key: string) => {
        const topic = options.topics.find((t) => t.key === key);
        set({ topic: topic?.key, title: topic && (!form.title || form.title === options.topics.find((t) => t.key === form.topic)?.title) ? topic.title : form.title });
    };
    const submit = async () => {
        const input = { ...form, model: aiVideo ? form.model ?? options.models.find((m) => m.default)?.id : undefined, script: aiVideo ? form.script : undefined };
        const problem = missing(input);
        setError(problem ?? "");
        if (problem) return;
        setBusy(true);
        try {
            setDone(await vm<{ work: string; canvasId?: string }>("create", input));
            toast.success("立项完成，画布已建好", workbenchMessageOptions.success);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    if (done) return <Page>
        <p className="text-sm">已建 <code>{done.work}</code></p>
        <div className="mt-4 flex gap-2">
            {done.canvasId ? <Button asChild><Link to={`/canvas/${done.canvasId}`}>打开画布</Link></Button> : null}
            <Button variant="outline" onClick={() => { setDone(undefined); setForm(empty); setTouched(new Set()); void load(); }}>再立一条</Button>
        </div>
    </Page>;

    return <Page>
        <Field label="话题" hint="从选题池、选题清单选，或手填新题">
            <Select value={form.topic ?? MANUAL_TOPIC} onValueChange={(v) => pickTopic(v === MANUAL_TOPIC ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={MANUAL_TOPIC}>手填新题（不关联选题）</SelectItem>
                    {options.topics.map((t) => <SelectItem key={t.key} value={t.key}>{t.title}<span className="text-muted-foreground"> · {t.file.replace(".md", "")}「{t.section}」 {t.status}</span></SelectItem>)}
                </SelectContent>
            </Select>
            {form.topic ? <p className="text-xs text-muted-foreground">{options.topics.find((t) => t.key === form.topic)?.hook}</p> : null}
        </Field>
        <Field label="片名"><Input value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
            <Field label="系列">
                <Select value={newSeries ? NEW_SERIES : form.series} onValueChange={(v) => { setNewSeries(v === NEW_SERIES); set({ series: v === NEW_SERIES ? "" : v }); }}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="选系列" /></SelectTrigger>
                    <SelectContent>
                        {options.series.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        <SelectItem value={NEW_SERIES}>新系列…</SelectItem>
                    </SelectContent>
                </Select>
                {newSeries ? <Input placeholder="新系列名，如 cats" value={form.series} onChange={(e) => set({ series: e.target.value.trim() })} /> : null}
            </Field>
            <Field label="slug" hint="小写字母、数字、连字符"><Input placeholder="sleep-debt" value={form.slug} onChange={(e) => set({ slug: e.target.value.trim() })} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
            {(Object.keys(CARD_LABELS) as CardKind[]).map((kind) => <Field key={kind} label={CARD_LABELS[kind]}
                hint={kind !== "direction" && direction?.defaults?.[kind] ? (form[kind] === direction.defaults[kind] ? "默认搭配" : "已换卡") : undefined}>
                <Select value={form[kind]} onValueChange={(v) => kind === "direction" ? pickDirection(v) : pickCard(kind, v)}>
                    <SelectTrigger className="w-full"><SelectValue placeholder={`选${CARD_LABELS[kind]}`} /></SelectTrigger>
                    <SelectContent>{options.cards[kind].map((c) => <SelectItem key={c.id} value={c.id}>{c.title}<span className="text-muted-foreground"> · {c.id}</span></SelectItem>)}</SelectContent>
                </Select>
            </Field>)}
        </div>
        <Field label="角色" hint="可多选，也可不选">
            <div className="flex flex-wrap gap-2">
                {options.characters.map((c) => {
                    const on = form.characters.includes(c.id);
                    return <Button key={c.id} size="sm" variant={on ? "default" : "outline"} aria-pressed={on}
                        onClick={() => set({ characters: on ? form.characters.filter((id) => id !== c.id) : [...form.characters, c.id] })}>{c.title}</Button>;
                })}
            </div>
        </Field>
        <Field label="制作路线" hint={form.pipeline ? (aiVideo ? "视频生成：视频大模型出画面" : "视频制作：Remotion 写代码做动画") : "由路线卡决定"}>
            <label className="flex items-center gap-2 text-sm"><Switch checked={form.horizontal} onCheckedChange={(v) => set({ horizontal: v })} />横屏 1920×1080（默认竖屏）</label>
        </Field>
        {aiVideo ? <div className="space-y-4 rounded-lg border border-border p-4">
            <Field label="模型">
                <Select value={form.model ?? options.models.find((m) => m.default)?.id} onValueChange={(v) => set({ model: v })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{options.models.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}<span className="text-muted-foreground"> · {m.note}</span></SelectItem>)}</SelectContent>
                </Select>
            </Field>
            <Field label="剧本" hint="原样写进 剧本.md，每条一个 ## 条目名；不填就留 ## c1 占位，以后在导演台写">
                <Textarea rows={10} className="font-mono" value={form.script ?? ""} onChange={(e) => set({ script: e.target.value || undefined })} />
            </Field>
        </div> : null}
        {error ? <p role="alert" className="whitespace-pre-wrap text-sm text-destructive">{error}</p> : null}
        <Button disabled={busy} onClick={() => void submit()}>{busy ? "正在立项、建画布…" : "立项"}</Button>
    </Page>;
}

function Page({ children }: { children: ReactNode }) {
    return <div className="h-full overflow-y-auto"><div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <h1 className="text-xl font-medium">立项</h1>
        {children}
    </div></div>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
    return <div className="space-y-1.5">
        <div className="flex items-baseline gap-2"><Label>{label}</Label>{hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}</div>
        {children}
    </div>;
}
