import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private client: Redis;
    private readonly logger: Logger = new Logger(RedisService.name);

    async onModuleInit() {
        this.client = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')
            .on('error', (err: Error) => {
                this.logger.error(err.message);
            })

        await this.client.ping();
    }

    async onModuleDestroy() {
        if (this.client) {
            await this.client.quit();
        }
    }

    async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds !== undefined) {
            await this.client.set(key, value, "EX", ttlSeconds)
        } else {
            await this.client.set(key, value)
        }
    }

    async get(key: string): Promise<string | null> {
        return await this.client.get(key)
    }

    async del(key: string): Promise<number> {
        return await this.client.del(key)
    }
}
