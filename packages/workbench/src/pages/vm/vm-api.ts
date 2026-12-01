// videomake：立项页的数据。选项和立项都经 /api/vm 调片子仓库的脚本（kit/canvas/vm_cli.mts），页面不存任何卡片内容。
export type CardKind = "direction" | "voice" | "style" | "pipeline";
export type Card = { id: string; title: string; path: string; defaults?: Partial<Record<Exclude<CardKind, "direction">, string>> };
export type Topic = { key: string; file: string; section: string; title: string; hook: string; heat: string; source: string; status: string };
export type VmOptions = {
    series: string[];
    cards: Record<CardKind, Card[]>;
    characters: { id: string; title: string }[];
    topics: Topic[];
    models: { id: string; title: string; job: string; note: string; default: boolean }[];
};
export type CreateInput = {
    series: string; slug: string; title: string; horizontal: boolean;
    direction: string; voice: string; style: string; pipeline: string;
    characters: string[]; topic?: string; model?: string; script?: string;
};

export const CARD_LABELS: Record<CardKind, string> = { direction: "方向卡", voice: "文案卡", style: "画风卡", pipeline: "路线卡" };
export const AI_VIDEO = "ai-video";
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SERIES = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export async function vm<T>(action: "options" | "create", body: object = {}): Promise<T> {
    const response = await fetch(`/api/vm/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({ ok: false, error: { message: `工作台返回 ${response.status}` } }));
    if (!data.ok) throw new Error(data.error?.message ?? `工作台返回 ${response.status}`);
    return data.result as T;
}

/** 必填和格式检查，和 new_work.py 的规则一致；返回第一条问题。 */
export function missing(input: CreateInput) {
    if (!input.title.trim()) return "片名没填";
    if (/[|\r\n]/.test(input.title)) return "片名里不能有 | 或换行";
    if (!SERIES.test(input.series)) return "系列只能用小写字母、数字和连字符，且以字母开头";
    if (!SLUG.test(input.slug)) return "slug 只能用小写字母、数字和连字符";
    for (const kind of Object.keys(CARD_LABELS) as CardKind[]) if (!input[kind]) return `${CARD_LABELS[kind]}没选`;
}
