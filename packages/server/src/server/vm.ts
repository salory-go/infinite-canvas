// videomake：工作台页面（立项等）调片子仓库脚本的通道。命令由 CANVAS_VM_COMMAND 给（同 storage/hooks.ts 的钩子命令），工作台本身不认识片子仓库。
import { spawn } from "node:child_process";
import path from "node:path";
import type { Express } from "express";
import { logger } from "../utils/logger.js";

const imageTypes: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

export function mountVm(app: Express, url: string, dataDirectory: string, command = process.env.CANVAS_VM_COMMAND, files = process.env.CANVAS_VM_FILES) {
    // 卡片页显示片子仓库里的图（角色姿势、画风样张）；只给根目录 CANVAS_VM_FILES 之内的图片
    app.get("/api/vm/file", (req, res) => {
        const rel = typeof req.query.path === "string" ? req.query.path : "";
        if (!files || !rel) return void res.sendStatus(404);
        const root = path.resolve(files);
        const target = path.resolve(root, rel);
        const type = imageTypes[path.extname(target).toLowerCase()];
        if (!type || !target.startsWith(root + path.sep)) return void res.sendStatus(404);
        res.type(type).sendFile(target, { headers: { "Cache-Control": "max-age=60" } }, (error) => { if (error && !res.headersSent) res.sendStatus(404); });
    });
    app.post("/api/vm/:action", async (req, res) => {
        const { action } = req.params;
        if (!command) return void res.status(501).json({ ok: false, error: { code: "VM_UNAVAILABLE", message: "工作台没配 CANVAS_VM_COMMAND：请用 VideoMake 的 canvas.bat 启动" } });
        if (!/^[a-z-]+$/.test(action)) return void res.status(400).json({ ok: false, error: { code: "VM_BAD_ACTION", message: `操作名无效：${action}` } });
        const { code, stdout, stderr } = await run(`${command} ${action}`, JSON.stringify(req.body ?? {}), { CANVAS_SERVER_URL: url, CANVAS_DATA_DIR: dataDirectory });
        if (code === 0) return void res.json({ ok: true, result: JSON.parse(stdout) });
        logger.warn(`仓库命令 ${action} 失败`, { code, stderr });
        res.status(400).json({ ok: false, error: { code: "VM_COMMAND_FAILED", message: stderr.trim() || `命令退出 ${code}` } });
    });
}

function run(command: string, input: string, env: Record<string, string>) {
    return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
        const child = spawn(command, { shell: true, windowsHide: true, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "pipe"] });
        let stdout = "";
        let stderr = "";
        child.stdout.setEncoding("utf8").on("data", chunk => { stdout += chunk; });
        child.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });
        child.once("error", reject);
        child.once("close", code => resolve({ code, stdout, stderr }));
        child.stdin.end(input, "utf8");
    });
}
