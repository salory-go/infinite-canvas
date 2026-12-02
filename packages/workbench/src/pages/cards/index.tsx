import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@infinite-canvas/plugin-sdk/ui/badge";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@infinite-canvas/plugin-sdk/ui/table";
import { Textarea } from "@infinite-canvas/plugin-sdk/ui/textarea";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { PageShell } from "@workbench/pages/vm/components/page-shell";
import { useSort } from "@workbench/pages/vm/components/sort";
import { repoImage, vm, type CardDetail, type CardEntry } from "@workbench/services/vm";

const ALL = "__all";
const source = (card: CardEntry) => `${card.root === "aip" ? "AIProgram" : "VideoMake"} ${card.file}`;

/** videomake：卡片。方向、文案、画风、路线、音色、角色卡和素材说明；图文卡（带姿势表、样张）显示图片。改了直接写回源文件。 */
export default function CardsPage() {
    const [cards, setCards] = useState<CardEntry[]>();
    const [error, setError] = useState("");
    const [category, setCategory] = useState(ALL);
    const [kind, setKind] = useState(ALL);
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState<string>();

    useEffect(() => { vm("cards-list").then(setCards, (e: Error) => setError(e.message)); }, []);
    const categories = [...new Set(cards?.map((c) => c.category))];
    const filtered = (cards ?? []).filter((c) => (category === ALL || c.category === category) && (kind === ALL || c.kind === kind) && (!query || `${c.title}${c.file}`.includes(query)));
    const { sorted: shown, head } = useSort(filtered, { title: (c) => c.title, category: (c) => c.category, kind: (c) => c.kind, source: (c) => source(c) });

    return <PageShell>
        <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-auto text-xl font-medium">卡片</h1>
            <Input className="w-48" placeholder="搜卡片" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value={ALL}>全部类别</SelectItem>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={kind} onValueChange={setKind}>
                <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value={ALL}>图文和纯文本</SelectItem><SelectItem value="图文">图文</SelectItem><SelectItem value="纯文本">纯文本</SelectItem></SelectContent>
            </Select>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!cards ? <p className="text-sm text-muted-foreground">正在读卡片…</p> : <Table>
            <TableHeader><TableRow>{head("title", "名称")}{head("category", "类别")}{head("kind", "类型")}{head("source", "来源")}</TableRow></TableHeader>
            <TableBody>{shown.map((c) => <TableRow key={c.id} className="cursor-pointer" onClick={() => setOpen(c.id)}>
                <TableCell className="font-medium"><div className="flex items-center gap-2">
                    {c.images[0] ? <img src={repoImage(c.images[0])} alt="" loading="lazy" className="size-8 rounded object-cover" /> : null}{c.title}
                </div></TableCell>
                <TableCell className="whitespace-nowrap text-xs">{c.category}</TableCell>
                <TableCell><Badge variant={c.kind === "图文" ? "default" : "outline"}>{c.kind}{c.images.length ? ` · ${c.images.length} 图` : ""}</Badge></TableCell>
                <TableCell className="max-w-80 truncate text-xs text-muted-foreground" title={source(c)}>{source(c)}</TableCell>
            </TableRow>)}</TableBody>
        </Table>}
        {open ? <CardDialog id={open} onClose={() => setOpen(undefined)} /> : null}
    </PageShell>;
}

function CardDialog({ id, onClose }: { id: string; onClose: () => void }) {
    const [card, setCard] = useState<CardDetail>();
    const [content, setContent] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => { vm("card-read", { id }).then((c) => { setCard(c); setContent(c.content); }, (e: Error) => setError(e.message)); }, [id]);
    const save = async () => {
        setBusy(true);
        try {
            const saved = await vm("card-save", { id, content, sha: card!.sha });
            setCard(saved);
            setContent(saved.content);
            toast.success(saved.root === "aip" ? "已写回 AIProgram 并同步到已安装的 skill（提交推送仍手动）" : "已写回仓库", workbenchMessageOptions.success);
        } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };
    return <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-5xl">
            <DialogHeader>
                <DialogTitle>{card ? `${card.category} · ${card.title}` : "卡片"}</DialogTitle>
                <DialogDescription>{card ? source(card) : ""}</DialogDescription>
            </DialogHeader>
            {card?.images.length ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {card.images.map((src) => <a key={src} href={repoImage(src)} target="_blank" rel="noreferrer" title={src}>
                    <img src={repoImage(src)} alt={src} loading="lazy" className="aspect-square w-full rounded border border-border bg-muted object-contain" />
                </a>)}
            </div> : null}
            {card ? <Textarea className="min-h-[50dvh] font-mono text-xs" value={content} onChange={(e) => setContent(e.target.value)} /> : <p className="text-sm text-muted-foreground">{error || "正在读…"}</p>}
            {card && error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <DialogFooter>
                <Button variant="ghost" onClick={onClose}>关闭</Button>
                <Button disabled={!card || busy || content === card.content} onClick={() => void save()}>{busy ? "保存中…" : "保存"}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
