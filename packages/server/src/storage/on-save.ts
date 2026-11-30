import { spawn } from "node:child_process";
import { logger } from "../utils/logger.js";
import type { FsStorage } from "./fs-storage.js";

const delay = 2000;
type Job = { due: number; running?: boolean; timer?: NodeJS.Timeout };

/** 在合并一轮存盘后运行本地命令，每张画布最多有一个命令在执行。 */
export function watchProjectSaves(storage: FsStorage, url: string, command = process.env.CANVAS_ON_SAVE) {
    if (!command) return;
    const jobs = new Map<string, Job>();
    const schedule = (id: string, job: Job) => {
        clearTimeout(job.timer);
        job.timer = setTimeout(() => {
            job.running = true;
            job.due = 0;
            void runSaveCommand(storage, url, command, id)
                .catch(error => logger.error("画布存盘命令失败", { projectId: id, error }))
                .finally(() => {
                    job.running = false;
                    if (!jobs.has(id)) return;
                    if (job.due) schedule(id, job);
                    else jobs.delete(id);
                });
        }, Math.max(0, job.due - Date.now()));
    };
    const unsubscribe = storage.subscribe(({ collection, key }) => {
        if (collection !== "projects") return;
        const job = jobs.get(key) ?? { due: 0 };
        jobs.set(key, job);
        job.due = Date.now() + delay;
        if (!job.running) schedule(key, job);
    });
    return () => {
        unsubscribe();
        for (const job of jobs.values()) clearTimeout(job.timer);
        jobs.clear();
    };
}

async function runSaveCommand(storage: FsStorage, url: string, command: string, id: string) {
    const row = await storage.read<{ vm?: { work?: unknown } }>("projects", id);
    const work = row?.value?.vm?.work;
    if (typeof work !== "string" || !work) return;
    const env = { ...process.env, CANVAS_PROJECT_ID: id, CANVAS_VM_WORK: work,
        CANVAS_DATA_DIR: storage.directory, CANVAS_SERVER_URL: url };
    await new Promise<void>((resolve, reject) => {
        const child = spawn(command, { shell: true, windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] });
        child.stdout.setEncoding("utf8").on("data", output => logger.info(`画布存盘 ${id} ${output.trimEnd()}`));
        child.stderr.setEncoding("utf8").on("data", output => logger.warn(`画布存盘 ${id} ${output.trimEnd()}`));
        child.once("error", reject);
        child.once("close", (code, signal) => code === 0 ? resolve() : reject(new Error(`命令退出 ${code ?? signal}`)));
    });
}
