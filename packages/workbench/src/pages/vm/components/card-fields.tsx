import type { ReactNode } from "react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Label } from "@infinite-canvas/plugin-sdk/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { Plus, X } from "lucide-react";
import { AI_VIDEO, CARD_KINDS, CARD_LABELS, directionPatch, type CardKind, type CharacterPick, type VmOptions, type WorkConfig } from "@workbench/services/vm";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
    return <div className="space-y-1.5">
        <div className="flex items-baseline gap-2"><Label>{label}</Label>{hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}</div>
        {children}
    </div>;
}

/**
 * 四张卡 + 角色 + 模型：立项、预设、改项目配置共用。
 * 选方向卡时，没手动改过（touched 里没有）的三张卡换成新方向的默认搭配。
 */
export function CardFields({ options, value, touched, onChange, onTouch }: {
    options: VmOptions; value: WorkConfig; touched: ReadonlySet<CardKind>;
    onChange: (patch: Partial<WorkConfig>) => void; onTouch: (kind: CardKind) => void;
}) {
    const direction = options.cards.direction.find((c) => c.id === value.direction);
    const pick = (kind: CardKind, id: string) => {
        if (kind !== "direction") {
            onTouch(kind);
            return onChange({ [kind]: id });
        }
        onChange(directionPatch(options, id, touched));
    };
    const defaultModel = options.models.find((m) => m.default)?.id ?? "";
    return <>
        <div className="grid gap-4 sm:grid-cols-2">
            {CARD_KINDS.map((kind) => <Field key={kind} label={CARD_LABELS[kind]}
                hint={kind !== "direction" && direction?.defaults?.[kind] ? (value[kind] === direction.defaults[kind] ? "默认搭配" : "已换卡") : undefined}>
                <Select value={value[kind]} onValueChange={(v) => pick(kind, v)}>
                    <SelectTrigger className="w-full"><SelectValue placeholder={`选${CARD_LABELS[kind]}`} /></SelectTrigger>
                    <SelectContent>{options.cards[kind].map((c) => <SelectItem key={c.id} value={c.id}>{c.title}<span className="text-muted-foreground"> · {c.id}</span></SelectItem>)}</SelectContent>
                </Select>
            </Field>)}
        </div>
        <CharacterFields options={options} value={value.characters} onChange={(characters) => onChange({ characters })} />
        {value.pipeline === AI_VIDEO ? <Field label="模型" hint="视频生成用">
            <Select value={value.model || defaultModel} onValueChange={(v) => onChange({ model: v })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{options.models.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}<span className="text-muted-foreground"> · {m.note}</span></SelectItem>)}</SelectContent>
            </Select>
        </Field> : null}
    </>;
}

const NO_VOICE = "__none";

/** 角色 1、角色 2…：每行选角色，再从音色卡池选他的音色（选角色时带出他的默认音色，没有就自己挑）；按钮加下一个角色。 */
function CharacterFields({ options, value, onChange }: { options: VmOptions; value: CharacterPick[]; onChange: (picks: CharacterPick[]) => void }) {
    const edit = (index: number, patch: Partial<CharacterPick>) => onChange(value.map((pick, i) => i === index ? { ...pick, ...patch } : pick));
    return <div className="space-y-3">
        {value.map((pick, index) => {
            const character = options.characters.find((c) => c.id === pick.id);
            return <Field key={index} label={`角色 ${index + 1}`} hint={pick.id && !character?.voice && !pick.voice ? "这个角色还没有音色，从音色卡池里选一个" : undefined}>
                <div className="flex gap-2">
                    <Select value={pick.id} onValueChange={(id) => edit(index, { id, voice: options.characters.find((c) => c.id === id)?.voice ?? "" })}>
                        <SelectTrigger className="w-full"><SelectValue placeholder="选角色" /></SelectTrigger>
                        <SelectContent>{options.characters.filter((c) => c.id === pick.id || !value.some((p) => p.id === c.id)).map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={pick.voice || NO_VOICE} onValueChange={(voice) => edit(index, { voice: voice === NO_VOICE ? "" : voice })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NO_VOICE}>不配音色</SelectItem>
                            {options.voices.map((v) => <SelectItem key={v.id} value={v.id}>{v.title}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Button type="button" variant="ghost" size="icon" aria-label={`删除角色 ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))}><X className="size-4" /></Button>
                </div>
            </Field>;
        })}
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...value, { id: "", voice: "" }])}><Plus className="size-4" />{value.length ? `添加角色 ${value.length + 1}` : "添加角色 1"}</Button>
    </div>;
}
