import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@infinite-canvas/plugin-sdk/ui/badge";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@infinite-canvas/plugin-sdk/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infinite-canvas/plugin-sdk/ui/tabs";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { Field } from "@workbench/pages/vm/components/card-fields";
import { PageShell } from "@workbench/pages/vm/components/page-shell";
import { TOPIC_STATUSES, vm, type Card, type Topic, type TopicStore } from "@workbench/services/vm";
import { useSort } from "@workbench/pages/vm/components/sort";
import { TaskPanel } from "./tasks";
import { TopicDrawer } from "./topic-drawer";

const ALL = "__all";
const NONE = "__none";
/** 参考热度是自由文本，取第一个数（“1.4 万”按 14000）当排序值。 */
const heatValue = (heat: string) => {
    const m = /(\d+(?:\.\d+)?)\s*(万)?/.exec(heat);
    return m ? Number(m[1]) * (m[2] ? 10000 : 1) : undefined;
};
const blank: Topic = { id: "", title: "", hook: "", points: "", heat: "", source: "", verify: "", group: "", direction: "", status: "备选", work: "", updated: "" };

/** videomake：选题。选题池和选题清单合成一份 选题.json；另有采集任务备忘录（待采集 → 已采集）。 */
export default function TopicsPage() {
    const [store, setStore] = useState<TopicStore>();
    const [directions, setDirections] = useState<Card[]>([]);
    const [error, setError] = useState("");
    const [group, setGroup] = useState(ALL);
    const [status, setStatus] = useState(ALL);
    const [query, setQuery] = useState("");
    const [editing, setEditing] = useState<Topic>();
    const [viewingId, setViewingId] = useState("");
    const viewing = store?.topics.find((t) => t.id === viewingId);

    const load = () => vm("topics-list").then(setStore, (e: Error) => setError(e.message));
    useEffect(() => {
        void load();
        vm("options").then((o) => setDirections(o.cards.direction), (e: Error) => setError(e.message));
    }, []);
    const remove = async (t: Topic) => {
        if (!window.confirm(`删除选题「${t.title}」？`)) return;
        await vm("topic-delete", { id: t.id }).then(load, (e: Error) => setError(e.message));
    };
    const directionTitle = (id: string) => directions.find((d) => d.id === id)?.title ?? id;
    const filtered = (store?.topics ?? []).filter((t) => (group === ALL || t.group === group) && (status === ALL || t.status === status)
        && (!query || `${t.title}${t.hook}${t.points}`.includes(query)));
    const { sorted: topics, head } = useSort(filtered, {
        id: (t) => t.id, title: (t) => t.title, heat: (t) => heatValue(t.heat), group: (t) => t.group,
        status: (t) => TOPIC_STATUSES.indexOf(t.status), updated: (t) => t.updated,
    });

    return <PageShell>
        <h1 className="text-xl font-medium">选题</h1>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Tabs defaultValue="topics">
            <TabsList><TabsTrigger value="topics">选题 {store ? store.topics.length : ""}</TabsTrigger><TabsTrigger value="tasks">采集任务 {store ? store.tasks.filter((t) => t.status === "待采集").length || "" : ""}</TabsTrigger></TabsList>
            <TabsContent value="topics" className="space-y-3 pt-3">
                <div className="flex flex-wrap gap-2">
                    <Input className="w-48" placeholder="搜选题、钩子" value={query} onChange={(e) => setQuery(e.target.value)} />
                    <Select value={group} onValueChange={setGroup}>
                        <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value={ALL}>全部分组</SelectItem>{store?.groups.map((g) => <SelectItem key={g.name} value={g.name}>{g.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value={ALL}>全部状态</SelectItem>{TOPIC_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button className="ml-auto" onClick={() => setEditing({ ...blank, group: group === ALL ? "" : group })}>新增选题</Button>
                </div>
                {group !== ALL && store?.groups.find((g) => g.name === group)?.note ? <p className="whitespace-pre-wrap text-xs text-muted-foreground">{store.groups.find((g) => g.name === group)!.note}</p> : null}
                {!store ? <p className="text-sm text-muted-foreground">正在读选题…</p> : <Table>
                    <TableHeader><TableRow>{head("id", "编号")}{head("title", "选题")}{head("heat", "参考热度")}{head("group", "分组 / 方向")}{head("status", "状态")}{head("updated", "更新")}<TableHead className="text-right">操作</TableHead></TableRow></TableHeader>
                    <TableBody>{topics.map((t) => <TableRow key={t.id} className="cursor-pointer" onClick={() => setViewingId(t.id)}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{t.id}</TableCell>
                        <TableCell className="max-w-72"><div className="font-medium">{t.title}</div><div className="line-clamp-2 text-xs text-muted-foreground">{t.hook}</div></TableCell>
                        <TableCell className="max-w-48"><div className="line-clamp-2 text-xs" title={t.heat}>{t.heat || "—"}</div></TableCell>
                        <TableCell className="text-xs"><div>{t.group}</div>{t.direction ? <div className="text-muted-foreground">{directionTitle(t.direction)}</div> : null}</TableCell>
                        <TableCell className="whitespace-nowrap"><Badge variant={t.status === "已立项" || t.status === "已发布" ? "secondary" : t.status === "放弃" ? "outline" : "default"}>{t.status}</Badge>{t.work ? <div className="text-xs text-muted-foreground">{t.work}</div> : null}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{t.updated}</TableCell>
                        <TableCell className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                            {t.status === "备选" || t.status === "立项中" ? <Button size="sm" variant="ghost" asChild><Link to={`/vm/new?topic=${t.id}`}>立项</Link></Button> : null}
                            <Button size="sm" variant="outline" onClick={() => setEditing(t)}>编辑</Button>
                            {t.status !== "已立项" && t.status !== "已发布" ? <Button size="sm" variant="ghost" onClick={() => void remove(t)}>删除</Button> : null}
                        </TableCell>
                    </TableRow>)}</TableBody>
                </Table>}
            </TabsContent>
            <TabsContent value="tasks" className="pt-3">{store ? <TaskPanel tasks={store.tasks} onChanged={load} /> : null}</TabsContent>
        </Tabs>
        {viewing ? <TopicDrawer topic={viewing} tasks={store?.tasks ?? []} directionTitle={directionTitle(viewing.direction)}
            onClose={() => setViewingId("")} onEdit={() => { setViewingId(""); setEditing(viewing); }} /> : null}
        {editing ? <TopicDialog topic={editing} groups={store?.groups.map((g) => g.name) ?? []} directions={directions}
            onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); void load(); }} /> : null}
    </PageShell>;
}

function TopicDialog({ topic, groups, directions, onClose, onSaved }: { topic: Topic; groups: string[]; directions: Card[]; onClose: () => void; onSaved: () => void }) {
    const [draft, setDraft] = useState(topic);
    const [error, setError] = useState("");
    const set = (patch: Partial<Topic>) => setDraft((d) => ({ ...d, ...patch }));
    const save = async () => {
        if (!draft.title.trim()) return setError("选题没填");
        try {
            await vm("topic-save", { ...draft, id: draft.id || undefined });
            toast.success("选题已保存", workbenchMessageOptions.success);
            onSaved();
        } catch (e) { setError((e as Error).message); }
    };
    const text = (key: keyof Topic, label: string, rows = 2) => <Field label={label}><Textarea rows={rows} value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} /></Field>;
    return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader><DialogTitle>{topic.id ? `编辑 ${topic.id}` : "新增选题"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
                <Field label="选题"><Input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></Field>
                {text("hook", "钩子")}{text("points", "要讲的点")}{text("heat", "参考热度", 3)}
                <div className="grid gap-3 sm:grid-cols-2">{text("source", "来源", 1)}{text("verify", "待核实", 1)}</div>
                <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="分组"><Input list="topic-groups" value={draft.group} onChange={(e) => set({ group: e.target.value })} /><datalist id="topic-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist></Field>
                    <Field label="方向卡">
                        <Select value={draft.direction || NONE} onValueChange={(v) => set({ direction: v === NONE ? "" : v })}>
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent><SelectItem value={NONE}>未定</SelectItem>{directions.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}</SelectContent>
                        </Select>
                    </Field>
                    <Field label="状态">
                        <Select value={draft.status} onValueChange={(v) => set({ status: v })}>
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>{TOPIC_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                        </Select>
                    </Field>
                </div>
                {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            </div>
            <DialogFooter><Button variant="ghost" onClick={onClose}>取消</Button><Button onClick={() => void save()}>保存</Button></DialogFooter>
        </DialogContent>
    </Dialog>;
}
