// videomake：本地钩子。画布存盘、打开画布、片子仓库文件变动三类事件各自去抖，再串行跑本地命令，写回和对齐不会互相踩。
import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { logger } from "../utils/logger.js";
import type { CanvasSession } from "../canvas/session.js";
import type { FsStorage } from "./fs-storage.js";

type Kind = "save" | "open" | "change";
type Job = { kind: Kind; collection?: "projects" | "library"; key: string; due: number; paths?: Set<string> };
type Env = Record<string, string | undefined>;

const delays: Record<Kind, number> = { save: 2000, open: 1500, change: 2000 };

/**
 * CANVAS_ON_SAVE：带片子标记的画布或资产库存盘后跑；CANVAS_ON_OPEN：网页打开带片子标记的画布后跑；
 * CANVAS_ON_CHANGE：CANVAS_WATCH_DIR 下有文件变动后跑，变动的相对路径按行放在 CANVAS_CHANGED。
 */
export function startLocalHooks(storage: FsStorage, url: string, session: CanvasSession, env: Env = process.env) {
    const commands: Record<Kind, string | undefined> = { save: env.CANVAS_ON_SAVE, open: env.CANVAS_ON_OPEN, change: env.CANVAS_ON_CHANGE };
    const jobs = new Map<string, Job>();
    const stops: (() => void)[] = [];
    let running = false;
    let timer: NodeJS.Timeout | undefined;
    const schedule = () => {
        if (running) return;
        clearTimeout(timer);
        const next = [...jobs].sort(([, a], [, b]) => a.due - b.due)[0];
        if (!next) return;
        const [id, job] = next;
        timer = setTimeout(() => {
            jobs.delete(id);
            running = true;
            void runJob(storage, url, commands[job.kind]!, job)
                .catch(error => logger.error("本地钩子失败", { kind: job.kind, key: job.key, error }))
                .finally(() => {
                    running = false;
                    schedule();
                });
        }, Math.max(0, job.due - Date.now()));
    };
    const enqueue = (job: Omit<Job, "due">) => {
        const id = `${job.kind}:${job.collection ?? ""}:${job.key}`;
        const paths = job.paths && new Set([...(jobs.get(id)?.paths ?? []), ...job.paths]);
        jobs.set(id, { ...job, paths, due: Date.now() + delays[job.kind] });
        schedule();
    };
    if (commands.save) stops.push(storage.subscribe(({ collection, key }) => {
        if (collection === "projects" || (collection === "library" && key === "state")) enqueue({ kind: "save", collection, key });
    }));
    if (commands.open) stops.push(session.onProjectOpen(projectId => enqueue({ kind: "open", collection: "projects", key: projectId })));
    if (commands.change && env.CANVAS_WATCH_DIR) {
        const watcher = watch(env.CANVAS_WATCH_DIR, { recursive: true }, (_event, file) => {
            if (file) enqueue({ kind: "change", key: "change", paths: new Set([String(file).replaceAll("\\", "/")]) });
        });
        watcher.on("error", error => logger.error("监听目录失败", { directory: env.CANVAS_WATCH_DIR, error }));
        stops.push(() => watcher.close());
    }
    return () => {
        for (const stop of stops) stop();
        clearTimeout(timer);
        jobs.clear();
    };
}

async function runJob(storage: FsStorage, url: string, command: string, { kind, collection, key, paths }: Job) {
    let work: string | undefined;
    if (collection === "projects") {
        const row = await storage.read<{ vm?: { work?: unknown } }>(collection, key);
        const tag = row?.value?.vm?.work;
        if (typeof tag !== "string" || !tag) return;
        work = tag;
    }
    const env = { ...process.env, CANVAS_EVENT: kind, CANVAS_COLLECTION: collection,
        CANVAS_PROJECT_ID: work ? key : undefined, CANVAS_VM_WORK: work, CANVAS_CHANGED: paths ? [...paths].join("\n") : undefined,
        CANVAS_DATA_DIR: storage.directory, CANVAS_SERVER_URL: url };
    await new Promise<void>((resolve, reject) => {
        const child = spawn(command, { shell: true, windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] });
        const label = kind === "change" ? "仓库变动" : `${kind === "open" ? "打开" : "存盘"} ${collection}/${key}`;
        child.stdout.setEncoding("utf8").on("data", output => logger.info(`${label} ${output.trimEnd()}`));
        child.stderr.setEncoding("utf8").on("data", output => logger.warn(`${label} ${output.trimEnd()}`));
        child.once("error", reject);
        child.once("close", (code, signal) => code === 0 ? resolve() : reject(new Error(`命令退出 ${code ?? signal}`)));
    });
}
