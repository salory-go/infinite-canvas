import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { TUWEN_PIPELINE, type CreateInput, type VmOptions } from "@workbench/services/vm";
import { Field } from "../components/card-fields";

const NO_BGM = "__none";

/**
 * 图文画风卡有没有被手动选过：改方向卡时，选过的不被默认搭配覆盖。
 * card-fields.tsx 的 touched 只认四张卡，这一张在这里自己记；套用预设、清空重来时 reset。
 */
export function useTuwenTouched() {
    const [touched, setTouched] = useState(false);
    return { touched, mark: () => setTouched(true), reset: () => setTouched(false) };
}

/** 随路线出现的选项：含图文的路线选图文画风卡（必选），配乐任何路线都能选（可选）。 */
export function RouteFields({ options, value, onChange, onPickStyle }: {
    options: VmOptions; value: CreateInput; onChange: (patch: Partial<CreateInput>) => void; onPickStyle: () => void;
}) {
    const direction = options.cards.direction.find((c) => c.id === value.direction);
    const defaultStyle = direction?.defaults?.tuwen_style;
    return <>
        {value.pipeline === TUWEN_PIPELINE ? <Field label="图文画风卡" hint={defaultStyle ? (value.tuwen_style === defaultStyle ? "默认搭配" : "已换卡") : "小红书图文那一套的画风"}>
            <Select value={value.tuwen_style} onValueChange={(v) => { onPickStyle(); onChange({ tuwen_style: v }); }}>
                <SelectTrigger className="w-full"><SelectValue placeholder="选图文画风卡" /></SelectTrigger>
                <SelectContent>{options.cards.tuwen_style.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}<span className="text-muted-foreground"> · {c.id}</span></SelectItem>)}</SelectContent>
            </Select>
        </Field> : null}
        <Field label="配乐" hint="写进立题.md 的卡；AI 短剧同时写进 film.json，不选时 film.json 用 bright112">
            <Select value={value.bgm || NO_BGM} onValueChange={(v) => onChange({ bgm: v === NO_BGM ? "" : v })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                    <SelectItem value={NO_BGM}>不选</SelectItem>
                    {options.bgms.map((b) => <SelectItem key={b.id} value={b.id}>{b.title}<span className="text-muted-foreground"> · {b.note}</span></SelectItem>)}
                </SelectContent>
            </Select>
        </Field>
    </>;
}
