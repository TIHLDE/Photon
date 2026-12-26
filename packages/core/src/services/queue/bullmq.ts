import {
    createIORedisClient,
    type Job,
    Queue,
    RedisConnection,
    Worker,
    type WorkerOptions,
} from "bullmq";
import { Redis } from "ioredis";
import type { QueueJob, QueueLike, QueueName, QueueService } from "./base";

/**
 * Hand BullMQ its Redis driver. ioredis is an optional peer since v6, which
 * BullMQ otherwise loads with a guarded `require` the first time a connection
 * opens — so a missing or unbundled driver would only show up at runtime.
 *
 * A factory rather than a shared client: BullMQ keeps its own reconnect options
 * and closes the connections it opened when a queue or worker closes.
 */
RedisConnection.clientFactory = ({ url, ...options }) =>
    createIORedisClient(url ? new Redis(url, options) : new Redis(options));

export class BullMQQueueService implements QueueService {
    private queues = new Map<QueueName, Queue>();

    constructor(private readonly redisUrl: string) {}

    getQueue<TData = unknown>(queueName: QueueName): QueueLike<TData> {
        if (!this.queues.has(queueName)) {
            const queue = new Queue(queueName, {
                connection: {
                    url: this.redisUrl,
                },
            });
            this.queues.set(queueName, queue);
        }

        return this.queues.get(queueName) as QueueLike<TData>;
    }

    createWorker<TData = unknown, TResult = unknown>(
        queueName: QueueName,
        processor: (job: QueueJob<TData, TResult>) => Promise<TResult>,
        options?: Omit<WorkerOptions, "connection">,
    ): Worker<TData, TResult> {
        return new Worker<TData, TResult>(
            queueName,
            (job: Job<TData, TResult>) => processor(job),
            {
                connection: {
                    url: this.redisUrl,
                },
                ...options,
            },
        );
    }
}

export { BullMQQueueService as QueueManager };
