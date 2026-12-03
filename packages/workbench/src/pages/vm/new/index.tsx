import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Switch } from "@infinite-canvas/plugin-sdk/ui/switch";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { AI_VIDEO, TUWEN_PIPELINE, directionPatch, missing, vm, type CardKind, type CreateInput, type Preset, type VmOptions } from "@workbench/services/vm";
import { CardFields, Field } from "../components/card-fields";
import { PageShell } from "../components/page-shell";
import { RouteFields, useTuwenTouched } from "./route-fields";

const MANUAL_TOPIC = "__manual";
const NEW_SERIES = "__new";
const NO_PRESET = "__none";
const empty: CreateInput = { series: "", slug: "", title: "", horizontal: false, direction: "", voice: "", style: "", pipeline: "", characters: [], model: "", tuwen_style: "", bgm: "" };

/** videomake：立项表单。预设一键带出系列、四张卡、角色、模型和画幅，立完可保留预设接着立下一条。 */
export default function VmNewPage() {
    const [params] = useSearchParams();
    const [options, setOptions] = useState<VmOptions>();
    const [presets, setPresets] = useState<Preset[]>([]);
    const [loadError, setLoadError] = useState("");
    const [form, setForm] = useState<CreateInput>({ ...empty, topic: params.get("topic") ?? undefined });
    const [preset, setPreset] = useState("");
    const [newSeries, setNewSeries] = useState(false);
    const [touched, setTouched] = useState<Set<CardKind>>(new Set());
    const tuwenTouched = useTuwenTouched();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState<{ work: string; canvasId?: string }>();

    const load = async () => {
        const [opts, saved] = await Promise.all([vm("options"), vm("presets-list")]);
        setOptions(opts);
        setPresets(saved.presets);
        const topic = opts.topics.find((t) => t.id === params.get("topic"));
        if (topic) setForm((f) => ({ ...f, title: f.title || topic.title, ...(!f.direction && topic.direction ? directionPatch(opts, topic.direction) : {}) }));
    };
    useEffect(() => { load().catch((e: Error) => setLoadError(e.message)); }, []);
    if (loadError) return <Page><p className="text-sm text-destructive">读立项选项失败：{loadError}</p></Page>;
    if (!options) return <Page><p className="text-sm text-muted-foreground">正在读选题、卡片和角色…</p></Page>;

    const set = (patch: Partial<CreateInput>) => setForm((f) => ({ ...f, ...patch }));
    const aiVideo = form.pipeline === AI_VIDEO;
    // 方向卡带来的默认搭配：选过图文画风卡就不覆盖
    const setPaired = (patch: Partial<CreateInput>) => {
        const { tuwen_style: _style, ...rest } = patch;
        set(tuwenTouched.touched ? rest : patch);
    };
    // 别的路线下选过的图文画风不存也不提交
    const routeOnly = (f: CreateInput) => ({ tuwen_style: f.pipeline === TUWEN_PIPELINE ? f.tuwen_style : "" });
    const applyPreset = (id: string) => {
        setPreset(id === NO_PRESET ? "" : id);
        const p = presets.find((item) => item.id === id);
        if (!p) return;
        setNewSeries(!options.series.includes(p.series));
        setTouched(new Set());
        tuwenTouched.reset();
        set({ series: p.series, direction: p.direction, voice: p.voice, style: p.style, pipeline: p.pipeline, characters: p.characters, model: p.model, horizontal: p.horizontal, tuwen_style: p.tuwen_style, bgm: p.bgm });
    };
    const savePreset = async () => {
        const name = window.prompt("预设名称", presets.find((p) => p.id === preset)?.name ?? "")?.trim();
        if (!name) return;
        const { series, direction, voice, style, pipeline, characters, model, horizontal } = form;
        try {
            const saved = await vm("preset-save", { id: presets.find((p) => p.id === preset && p.name === name)?.id, name, series, direction, voice, style, pipeline, characters, model: aiVideo ? model : "", horizontal, ...routeOnly(form) });
            setPresets((await vm("presets-list")).presets);
            setPreset(saved.id!);
            toast.success(`预设「${name}」已保存`, workbenchMessageOptions.success);
        } catch (e) { setError((e as Error).message); }
    };
    const deletePreset = async () => {
        const p = presets.find((item) => item.id === preset);
        if (!p || !window.confirm(`删除预设「${p.name}」？`)) return;
        await vm("preset-delete", { id: p.id }).catch((e: Error) => setError(e.message));
        setPresets((await vm("presets-list")).presets);
        setPreset("");
    };
    const pickTopic = (id: string) => {
        const old = options.topics.find((t) => t.id === form.topic);
        const topic = options.topics.find((t) => t.id === id);
        setPaired({ topic: topic?.id, title: topic && (!form.title || form.title === old?.title) ? topic.title : form.title,
            ...(!form.direction && topic?.direction ? directionPatch(options, topic.direction, touched) : {}) });
    };
    const submit = async () => {
        const input = { ...form, ...routeOnly(form), model: aiVideo ? form.model || (options.models.find((m) => m.default)?.id ?? "") : "", script: aiVideo ? form.script : undefined };
        const problem = missing(input);
        setError(problem ?? "");
        if (problem) return;
        setBusy(true);
        try {
            setDone(await vm("create", input));
            toast.success("立项完成，画布已建好", workbenchMessageOptions.success);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };
    const next = async (keep: boolean) => {
        setDone(undefined);
        setForm((f) => keep ? { ...f, slug: "", title: "", topic: undefined, script: undefined } : empty);
        if (!keep) { setTouched(new Set()); tuwenTouched.reset(); setPreset(""); }
        await load();
    };

    if (done) return <Page>
        <p className="text-sm">已建 <code>{done.work}</code></p>
        <div className="mt-4 flex flex-wrap gap-2">
            {done.canvasId ? <Button asChild><Link to={`/canvas/${done.canvasId}`}>打开画布</Link></Button> : null}
            <Button variant="outline" onClick={() => void next(true)}>同样配置再立一条</Button>
            <Button variant="outline" onClick={() => void next(false)}>清空重来</Button>
            <Button variant="ghost" asChild><Link to="/vm">回项目列表</Link></Button>
        </div>
    </Page>;

    return <Page>
        <Field label="预设" hint="一键带出系列、卡片、角色、模型、配乐和画幅；批量立同一种风格时用">
            <div className="flex gap-2">
                <Select value={preset || NO_PRESET} onValueChange={applyPreset}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NO_PRESET}>不用预设</SelectItem>
                        {presets.map((p) => <SelectItem key={p.id} value={p.id!}>{p.name}<span className="text-muted-foreground"> · {p.series} · {p.direction}</span></SelectItem>)}
                    </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => void savePreset()}>存为预设</Button>
                {preset ? <Button variant="ghost" onClick={() => void deletePreset()}>删除</Button> : null}
            </div>
        </Field>
        <Field label="话题" hint="来自选题页；也可手填新题">
            <Select value={form.topic ?? MANUAL_TOPIC} onValueChange={(v) => pickTopic(v === MANUAL_TOPIC ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={MANUAL_TOPIC}>手填新题（不关联选题）</SelectItem>
                    {options.topics.map((t) => <SelectItem key={t.id} value={t.id}>{t.title}<span className="text-muted-foreground"> · {t.id}「{t.group}」 {t.status}</span></SelectItem>)}
                </SelectContent>
            </Select>
            {form.topic ? <p className="text-xs text-muted-foreground">{options.topics.find((t) => t.id === form.topic)?.hook}</p> : null}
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
        <CardFields options={options} value={form} touched={touched} onChange={setPaired} onTouch={(k) => setTouched((t) => new Set(t).add(k))} />
        <RouteFields options={options} value={form} onChange={set} onPickStyle={tuwenTouched.mark} />
        <Field label="制作路线" hint={form.pipeline ? (aiVideo ? "视频生成：视频大模型出画面" : "视频制作：Remotion 写代码做动画") : "由路线卡决定"}>
            <label className="flex items-center gap-2 text-sm"><Switch checked={form.horizontal} onCheckedChange={(v) => set({ horizontal: v })} />横屏 1920×1080（默认竖屏）</label>
        </Field>
        {aiVideo ? <Field label="剧本" hint="原样写进 剧本.md，每条一个 ## 条目名；不填就留 ## c1 占位，以后在导演台写">
            <Textarea rows={10} className="font-mono" value={form.script ?? ""} onChange={(e) => set({ script: e.target.value || undefined })} />
        </Field> : null}
        {error ? <p role="alert" className="whitespace-pre-wrap text-sm text-destructive">{error}</p> : null}
        <div className="flex gap-2">
            <Button disabled={busy} onClick={() => void submit()}>{busy ? "正在立项、建画布…" : "立项"}</Button>
            <Button variant="ghost" asChild><Link to="/vm">取消</Link></Button>
        </div>
    </Page>;
}

function Page({ children }: { children: ReactNode }) {
    return <PageShell narrow>
        <h1 className="text-xl font-medium">立项</h1>
        {children}
    </PageShell>;
}
