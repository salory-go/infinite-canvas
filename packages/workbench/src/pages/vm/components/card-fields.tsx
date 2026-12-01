import type { ReactNode } from "react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Label } from "@infinite-canvas/plugin-sdk/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { AI_VIDEO, CARD_KINDS, CARD_LABELS, directionPatch, type CardKind, type VmOptions, type WorkConfig } from "@workbench/services/vm";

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
        <Field label="角色" hint="可多选，也可不选">
            <div className="flex flex-wrap gap-2">
                {options.characters.map((c) => {
                    const on = value.characters.includes(c.id);
                    return <Button key={c.id} size="sm" variant={on ? "default" : "outline"} aria-pressed={on}
                        onClick={() => onChange({ characters: on ? value.characters.filter((id) => id !== c.id) : [...value.characters, c.id] })}>{c.title}</Button>;
                })}
            </div>
        </Field>
        {value.pipeline === AI_VIDEO ? <Field label="模型" hint="视频生成用">
            <Select value={value.model || defaultModel} onValueChange={(v) => onChange({ model: v })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{options.models.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}<span className="text-muted-foreground"> · {m.note}</span></SelectItem>)}</SelectContent>
            </Select>
        </Field> : null}
    </>;
}
