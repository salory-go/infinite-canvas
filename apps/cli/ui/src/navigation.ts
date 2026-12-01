import { FilePlus2, FileText, Images, Maximize2, MessageSquare } from "lucide-react";

export const navigationTools = [
    // videomake：立项（起新片子）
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
