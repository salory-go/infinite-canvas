import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@infinite-canvas/plugin-sdk/ui/badge";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@workbench/components/ui/sheet";
import { PLATFORMS, type CollectTask, type Topic } from "@workbench/services/vm";

/** 参考热度里一条样本一行：按分号和换行拆开。 */
const samples = (heat: string) => heat.split(/[；;\n]+/).map((line) => line.trim()).filter(Boolean);

function Block({ title, children }: { title: string; children: ReactNode }) {
    return <section className="space-y-1"><h3 className="text-xs font-medium text-muted-foreground">{title}</h3>{children}</section>;
}

/** videomake：点一条选题，右侧抽屉看这条选题采集阶段的全部内容（钩子、要讲的点、对标样本、来源和采集任务）。 */
export function TopicDrawer({ topic, tasks, directionTitle, onClose, onEdit }: {
    topic: Topic; tasks: CollectTask[]; directionTitle: string; onClose: () => void; onEdit: () => void;
}) {
    const text = (value: string) => <p className="whitespace-pre-wrap text-sm">{value}</p>;
    const mentioned = tasks.filter((task) => new RegExp(`\b${task.id}\b`).test(`${topic.source} ${topic.heat}`));
    const lines = samples(topic.heat);
    return <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent aria-describedby={undefined} className="gap-0 data-[side=right]:w-[min(560px,100vw)] data-[side=right]:sm:max-w-none">
            <SheetHeader className="border-b">
                <SheetTitle className="flex items-center gap-2">{topic.title}<Badge variant="outline">{topic.status}</Badge></SheetTitle>
                <SheetDescription>{topic.id} · {topic.group || "未分组"}{directionTitle ? ` · ${directionTitle}` : ""}{topic.work ? ` · 片子 ${topic.work}` : ""}</SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {topic.hook ? <Block title="钩子">{text(topic.hook)}</Block> : null}
                {topic.points ? <Block title="要讲的点">{text(topic.points)}</Block> : null}
                <Block title="对标样本（参考热度）">{lines.length
                    ? <ul className="list-disc space-y-1 pl-5 text-sm">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
                    : <p className="text-sm text-muted-foreground">还没记。采集时把前 1–3 条样本记在“参考热度”里：赞 / 评、账号、标题、链接。</p>}</Block>
                {topic.source ? <Block title="来源">{text(topic.source)}</Block> : null}
                {mentioned.map((task) => <Block key={task.id} title={`采集任务 ${task.id} · ${PLATFORMS[task.platform] ?? task.platform} · ${task.status}`}>
                    <div className="flex flex-wrap gap-1">{task.keywords.map((keyword) => <Badge key={keyword} variant="outline">{keyword}</Badge>)}</div>
                    {task.purpose ? <p className="text-xs text-muted-foreground">用途：{task.purpose}</p> : null}
                    {task.collected ? <p className="text-xs text-muted-foreground">采集于 {task.collected}</p> : null}
                    {task.result ? text(task.result) : null}
                </Block>)}
                {topic.verify ? <Block title="待核实">{text(topic.verify)}</Block> : null}
            </div>
            <div className="flex justify-end gap-2 border-t p-3">
                {topic.status === "备选" || topic.status === "立项中" ? <Button asChild><Link to={`/vm/new?topic=${topic.id}`}>立项</Link></Button> : null}
                <Button variant="outline" onClick={onEdit}>编辑</Button>
            </div>
        </SheetContent>
    </Sheet>;
}
