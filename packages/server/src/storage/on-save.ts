// 合并同一记录的存盘事件，并串行运行本地写回命令。
import { spawn } from "node:child_process";
import { logger } from "../utils/logger.js";
import type { FsStorage } from "./fs-storage.js";

const delay = 2000;
type Job = { collection: "projects" | "library"; key: string; due: number };

export function watchStorageSaves(storage: FsStorage, url: string, command = process.env.CANVAS_ON_SAVE) {
    if (!command) return;
    const jobs = new Map<string, Job>();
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
            void runSaveCommand(storage, url, command, job)
                .catch(error => logger.error("存盘命令失败", { collection: job.collection, key: job.key, error }))
                .finally(() => {
                    running = false;
                    schedule();
                });
        }, Math.max(0, job.due - Date.now()));
    };
    const unsubscribe = storage.subscribe(({ collection, key }) => {
        if (collection !== "projects" && (collection !== "library" || key !== "state")) return;
        jobs.set(`${collection}:${key}`, { collection, key, due: Date.now() + delay });
        schedule();
    });
    return () => {
        unsubscribe();
        clearTimeout(timer);
        jobs.clear();
    };
}

async function runSaveCommand(storage: FsStorage, url: string, command: string, { collection, key }: Job) {
    let work: string | undefined;
    if (collection === "projects") {
        const row = await storage.read<{ vm?: { work?: unknown } }>(collection, key);
        const tag = row?.value?.vm?.work;
        if (typeof tag !== "string" || !tag) return;
        work = tag;
    }
    const env = { ...process.env, CANVAS_COLLECTION: collection,
        CANVAS_PROJECT_ID: work ? key : undefined, CANVAS_VM_WORK: work,
        CANVAS_DATA_DIR: storage.directory, CANVAS_SERVER_URL: url };
    await new Promise<void>((resolve, reject) => {
        const child = spawn(command, { shell: true, windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] });
        const label = `存盘 ${collection}/${key}`;
        child.stdout.setEncoding("utf8").on("data", output => logger.info(`${label} ${output.trimEnd()}`));
        child.stderr.setEncoding("utf8").on("data", output => logger.warn(`${label} ${output.trimEnd()}`));
        child.once("error", reject);
        child.once("close", (code, signal) => code === 0 ? resolve() : reject(new Error(`命令退出 ${code ?? signal}`)));
    });
}
