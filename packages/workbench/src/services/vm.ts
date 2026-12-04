// videomake：选题、立项、项目、卡片几个页面的数据。都经 /api/vm 调片子仓库的脚本（kit/canvas/vm_cli.mts），页面不存业务数据。
export type CardKind = "direction" | "voice" | "style" | "pipeline";
/** 图文画风卡不属于四张卡（不进清单列和项目配置），只在路线卡 scripted-animation-tuwen 时选。 */
export type PairedKind = CardKind | "tuwen_style";
export type Card = { id: string; title: string; path: string; defaults?: Partial<Record<Exclude<PairedKind, "direction">, string>> };
export type Bgm = { id: string; title: string; file: string; note: string };
export type Topic = {
    id: string; title: string; hook: string; points: string; heat: string; source: string; verify: string;
    group: string; direction: string; status: string; work: string; updated: string;
};
export type CollectTask = {
    id: string; platform: string; keywords: string[]; sort: string; per_keyword: number; content_type: string;
    purpose: string; status: string; created: string; collected: string; result: string;
};
export type TopicStore = { groups: { name: string; note: string }[]; topics: Topic[]; tasks: CollectTask[] };
export type VmOptions = {
    series: string[];
    cards: Record<PairedKind, Card[]>;
    bgms: Bgm[];
    characters: { id: string; title: string; voice: string }[];
    voices: { id: string; title: string; character: string }[];
    topics: Topic[];
    models: { id: string; title: string; job: string; note: string; default: boolean }[];
};
/** 角色和这条片子给他配的音色卡（空是不配）。 */
export type CharacterPick = { id: string; voice: string };
export type WorkConfig = Record<CardKind, string> & { characters: CharacterPick[]; model: string };
export type Metrics = { item_id: string; published: string; plays: number; likes: number; comments: number; collects: number; shares: number; url: string };
export type Work = {
    key: string; series: string; no: string; slug: string; title: string; line: string; status: string;
    duration: string; publish: string; cards: Record<CardKind, string>; characters: CharacterPick[]; model: string;
    ai_video: boolean; updated: string; canvasId?: string; metrics?: Metrics;
    /** 流水线走到哪一步（VideoMake kit/scripts/stage.py）：who 是 agent / agent→用户 / 用户，已发布时为空 */
    stage: { stage: string; who: string; next: string };
};
export type Preset = { id?: string; name: string; series: string; horizontal: boolean; tuwen_style: string; bgm: string } & WorkConfig;
export type CreateInput = {
    series: string; slug: string; title: string; horizontal: boolean;
    characters: CharacterPick[]; topic?: string; model: string; script?: string; tuwen_style: string; bgm: string;
} & Record<CardKind, string>;
export type CardEntry = { id: string; category: string; title: string; root: "vm" | "aip"; file: string; kind: "图文" | "纯文本"; images: string[] };
export type CardDetail = CardEntry & { content: string; sha: string };

export const CARD_LABELS: Record<CardKind, string> = { direction: "方向卡", voice: "文案卡", style: "画风卡", pipeline: "路线卡" };
export const CARD_KINDS = Object.keys(CARD_LABELS) as CardKind[];
export const AI_VIDEO = "ai-video";
export const TUWEN_PIPELINE = "scripted-animation-tuwen";
export const TOPIC_STATUSES = ["备选", "立项中", "已立项", "放弃"];  // 发布是片子的状态，不在选题上
export const PLATFORMS: Record<string, string> = { douyin: "抖音", xhs: "小红书", kuaishou: "快手", channels: "视频号", tiktok: "TikTok" };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SERIES = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

type Actions = {
    options: VmOptions; create: { work: string; canvasId?: string };
    "topics-list": TopicStore; "topic-save": Topic; "topic-delete": unknown; "task-save": CollectTask; "task-delete": unknown;
    "works-list": Work[]; "work-update": Work; "metrics-posts": (Metrics & { desc: string; work: string | null })[]; "metrics-link": Metrics; "metrics-unlink": unknown; "metrics-sync": { fetched: string; refresh?: { added?: number; skipped?: boolean; reason?: string } | null };
    "presets-list": { presets: Preset[] }; "preset-save": Preset; "preset-delete": unknown;
    "cards-list": CardEntry[]; "card-read": CardDetail; "card-save": CardDetail;
};

export async function vm<A extends keyof Actions>(action: A, body: object = {}): Promise<Actions[A]> {
    const response = await fetch(`/api/vm/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({ ok: false, error: { message: `工作台返回 ${response.status}` } }));
    if (!data.ok) throw new Error(data.error?.message ?? `工作台返回 ${response.status}`);
    return data.result;
}

/** 选方向卡：其余三张按它的默认搭配填，手改过的（touched）不动。 */
export function directionPatch(options: VmOptions, id: string, touched: ReadonlySet<CardKind> = new Set()): Partial<CreateInput> {
    const defaults = options.cards.direction.find((c) => c.id === id)?.defaults ?? {};
    return { direction: id, ...Object.fromEntries(Object.entries(defaults).filter(([k]) => !touched.has(k as CardKind))) };
}

export const repoImage = (path: string) => `/api/vm/file?path=${encodeURIComponent(path)}`;

/** 必填和格式检查，和 new_work.py 的规则一致；返回第一条问题。 */
export function missing(input: CreateInput) {
    if (!input.title.trim()) return "片名没填";
    if (/[|\r\n]/.test(input.title)) return "片名里不能有 | 或换行";
    if (!SERIES.test(input.series)) return "系列只能用小写字母、数字和连字符，且以字母开头";
    if (!SLUG.test(input.slug)) return "slug 只能用小写字母、数字和连字符";
    for (const kind of CARD_KINDS) if (!input[kind]) return `${CARD_LABELS[kind]}没选`;
    if (input.pipeline === TUWEN_PIPELINE && !input.tuwen_style) return "图文画风卡没选（路线卡含图文时必选）";
    const empty = input.characters.findIndex((c) => !c.id);
    if (empty >= 0) return `角色 ${empty + 1} 没选（不要就删掉这一行）`;
}
