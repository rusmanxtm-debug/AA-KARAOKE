/**
 * Download Limiter (Semaphore Pattern)
 * Membatasi jumlah download YouTube yang berjalan bersamaan
 * agar tidak membebani CPU/RAM dan menghindari YouTube throttling.
 */

type QueuedTask<T> = {
    task: () => Promise<T>;
    resolve: (value: T) => void;
    reject: (reason: any) => void;
};

class DownloadLimiter {
    private maxConcurrent: number;
    private running: number = 0;
    private queue: QueuedTask<any>[] = [];

    constructor(maxConcurrent: number = 3) {
        this.maxConcurrent = maxConcurrent;
    }

    /**
     * Execute a task with concurrency limiting.
     * If max concurrent tasks are running, the task will be queued.
     */
    async execute<T>(task: () => Promise<T>): Promise<T> {
        if (this.running < this.maxConcurrent) {
            return this.runTask(task);
        }

        // Queue the task and wait
        return new Promise<T>((resolve, reject) => {
            this.queue.push({ task, resolve, reject });
            console.log(`[DownloadLimiter] Task queued. Running: ${this.running}/${this.maxConcurrent}, Queued: ${this.queue.length}`);
        });
    }

    private async runTask<T>(task: () => Promise<T>): Promise<T> {
        this.running++;
        console.log(`[DownloadLimiter] Task started. Running: ${this.running}/${this.maxConcurrent}, Queued: ${this.queue.length}`);

        try {
            const result = await task();
            return result;
        } finally {
            this.running--;
            console.log(`[DownloadLimiter] Task finished. Running: ${this.running}/${this.maxConcurrent}, Queued: ${this.queue.length}`);
            this.processNext();
        }
    }

    private processNext() {
        if (this.queue.length === 0 || this.running >= this.maxConcurrent) return;

        const next = this.queue.shift()!;
        this.runTask(next.task)
            .then(next.resolve)
            .catch(next.reject);
    }

    /** Get current status for monitoring */
    getStatus() {
        return {
            running: this.running,
            queued: this.queue.length,
            maxConcurrent: this.maxConcurrent
        };
    }
}

// Singleton instance - shared across all server actions
// Max 3 concurrent YouTube downloads to prevent CPU/RAM overload
export const youtubeDownloadLimiter = new DownloadLimiter(3);
