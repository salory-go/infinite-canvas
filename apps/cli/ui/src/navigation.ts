import { FilePlus2, FileText, Images, Lightbulb, Maximize2, MessageSquare, SquareLibrary } from "lucide-react";

export const navigationTools = [
    // videomake：选题 → 立项（项目列表）→ 画布；卡片管方向、文案、画风、路线、角色等卡
    {
        slug: "topics",
        label: "选题",
        icon: Lightbulb,
    },
    {
        slug: "vm",
        label: "立项",
        icon: FilePlus2,
    },
    {
        slug: "canvas",
        label: "画布",
        icon: Maximize2,
    },
    {
        slug: "create",
        label: "创作",
        icon: MessageSquare,
    },
    {
        slug: "cards",
        label: "卡片",
        icon: SquareLibrary,
    },
    {
        slug: "assets",
        label: "资产",
        icon: Images,
    },
    {
        slug: "prompts",
        label: "素材",
        icon: FileText,
    },
] as const;
