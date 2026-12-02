import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@infinite-canvas/plugin-sdk/ui/badge";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@infinite-canvas/plugin-sdk/ui/table";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { Field } from "@workbench/pages/vm/components/card-fields";
import { useSort } from "@workbench/pages/vm/components/sort";
import { PLATFORMS, vm, type CollectTask } from "@workbench/services/vm";

const blank: CollectTask = { id: "", platform: "douyin", keywords: [], sort: "most_liked", per_keyword: 10, content_type: "all", purpose: "", status: "待采集", created: "", collected: "", result: "" };
const CONTENT_TYPES: Record<string, string> = { all: "全部", video: "视频", images: "图文" };

/** 采集任务备忘录：这里只记“要采什么”，真正采集由人或 agent 用 CreatorHub 跑一次，跑完回来标“已采集”并写结果。 */
export function TaskPanel({ tasks, onChanged }: { tasks: CollectTask[]; onChanged: () => void }) {
    const [editing, setEditing] = useState<CollectTask>();
    const [error, setError] = useState("");
    const { sorted, head } = useSort(tasks, { id: (t) => t.id, status: (t) => t.status, created: (t) => t.created, collected: (t) => t.collected });
    const remove = async (t: CollectTask) => {
        if (!window.confirm(`删除采集任务 ${t.id}？`)) return;
        await vm("task-delete", { id: t.id }).then(onChanged, (e: Error) => setError(e.message));
    };
    return <div className="space-y-3">
        <div className="flex items-center gap-2">
            <p className="mr-auto text-xs text-muted-foreground">单次最多 10 个关键词、每词默认 10 条最高赞、不抓评论；不定时，需要时叫 agent 用 CreatorHub 跑一次。</p>
            <Button onClick={() => setEditing(blank)}>新增任务</Button>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Table>
            <TableHeader><TableRow>{head("id", "任务")}<TableHead>关键词</TableHead><TableHead>用途</TableHead>{head("status", "状态")}<TableHead>结果</TableHead><TableHead className="text-right">操作</TableHead></TableRow></TableHeader>
            <TableBody>{sorted.map((t) => <TableRow key={t.id}>
                <TableCell className="whitespace-nowrap text-xs"><div className="font-medium">{t.id} · {PLATFORMS[t.platform] ?? t.platform}</div><div className="text-muted-foreground">每词 {t.per_keyword} 条 · {CONTENT_TYPES[t.content_type] ?? t.content_type} · {t.created}</div></TableCell>
                <TableCell className="max-w-64"><div className="flex flex-wrap gap-1">{t.keywords.map((k) => <Badge key={k} variant="outline">{k}</Badge>)}</div></TableCell>
                <TableCell className="max-w-56 text-xs">{t.purpose}</TableCell>
                <TableCell className="whitespace-nowrap"><Badge variant={t.status === "已采集" ? "secondary" : "default"}>{t.status}</Badge>{t.collected ? <div className="text-xs text-muted-foreground">{t.collected}</div> : null}</TableCell>
                <TableCell className="max-w-56 whitespace-pre-wrap text-xs">{t.result}</TableCell>
                <TableCell className="whitespace-nowrap text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditing(t)}>{t.status === "待采集" ? "编辑 / 标已采集" : "编辑"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void remove(t)}>删除</Button>
                </TableCell>
            </TableRow>)}</TableBody>
        </Table>
        {editing ? <TaskDialog task={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); onChanged(); }} /> : null}
    </div>;
}

function TaskDialog({ task, onClose, onSaved }: { task: CollectTask; onClose: () => void; onSaved: () => void }) {
    const [draft, setDraft] = useState({ ...task, keywordText: task.keywords.join("\n") });
    const [error, setError] = useState("");
    const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
    const save = async () => {
        // 建立、采集日期由后端定
        const { keywordText, created: _c, collected: _d, ...rest } = draft;
        const keywords = keywordText.split(/[\n,，]/).map((k) => k.trim()).filter(Boolean);
        try {
            await vm("task-save", { ...rest, id: rest.id || undefined, keywords });
            toast.success("采集任务已保存", workbenchMessageOptions.success);
            onSaved();
        } catch (e) { setError((e as Error).message); }
    };
    const pick = (value: string, onValueChange: (v: string) => void, items: Record<string, string>) => <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>{Object.entries(items).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
    </Select>;
    return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader><DialogTitle>{task.id ? `采集任务 ${task.id}` : "新增采集任务"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="平台">{pick(draft.platform, (v) => set({ platform: v }), PLATFORMS)}</Field>
                    <Field label="内容类型">{pick(draft.content_type, (v) => set({ content_type: v }), CONTENT_TYPES)}</Field>
                    <Field label="每词条数"><Input type="number" min={1} max={20} value={draft.per_keyword} onChange={(e) => set({ per_keyword: Number(e.target.value) })} /></Field>
                </div>
                <Field label="关键词" hint="一行一个，最多 10 个；按最高赞排序"><Textarea rows={5} value={draft.keywordText} onChange={(e) => set({ keywordText: e.target.value })} /></Field>
                <Field label="用途" hint="为哪个选题、想看什么"><Textarea rows={2} value={draft.purpose} onChange={(e) => set({ purpose: e.target.value })} /></Field>
                <Field label="状态">{pick(draft.status, (v) => set({ status: v }), { 待采集: "待采集", 已采集: "已采集" })}</Field>
                {draft.status === "已采集" ? <Field label="结果" hint="CreatorHub 任务号、结论、加进了哪些选题"><Textarea rows={3} value={draft.result} onChange={(e) => set({ result: e.target.value })} /></Field> : null}
                {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            </div>
            <DialogFooter><Button variant="ghost" onClick={onClose}>取消</Button><Button onClick={() => void save()}>保存</Button></DialogFooter>
        </DialogContent>
    </Dialog>;
}
