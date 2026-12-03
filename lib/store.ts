import { promises as fs } from "node:fs";
import path from "node:path";

export type StoreBackend = "upstash" | "file" | "memory";

export type StoreStatus = {
  backend: StoreBackend;
  persistent: boolean;
};

type Backend = StoreStatus & {
  increment(username: string): Promise<number>;
  get(username: string): Promise<number>;
  getMany(usernames: string[]): Promise<Record<string, number>>;
};

const KEY_PREFIX = "ghpvc:views:v1:";

function keyFor(username: string): string {
  return `${KEY_PREFIX}${username}`;
}

function createMemoryBackend(): Backend {
  const counts = new Map<string, number>();
  return {
    backend: "memory",
    persistent: false,
    async increment(username) {
      const next = (counts.get(username) ?? 0) + 1;
      counts.set(username, next);
      return next;
    },
    async get(username) {
      return counts.get(username) ?? 0;
    },
    async getMany(usernames) {
      return Object.fromEntries(usernames.map((username) => [username, counts.get(username) ?? 0]));
    },
  };
}

function createFileBackend(filePath: string): Backend {
  let cache: Record<string, number> | null = null;
  let loadPromise: Promise<Record<string, number>> | null = null;
  let writeQueue: Promise<void> = Promise.resolve();

  function readCount(data: Record<string, number>, username: string): number {
    if (!Object.hasOwn(data, username)) return 0;
    const value = data[username];
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  async function load(): Promise<Record<string, number>> {
    if (cache) return cache;
    if (!loadPromise) {
      loadPromise = (async () => {
        try {
          const contents = await fs.readFile(filePath, "utf8");
          const parsed = JSON.parse(contents) as unknown;
          cache =
            parsed && typeof parsed === "object" && !Array.isArray(parsed)
              ? (parsed as Record<string, number>)
              : {};
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code !== "ENOENT") {
            console.error("[ghpvc] Could not read local counter file.", error);
          }
          cache = {};
        }
        return cache;
      })();
    }
    return loadPromise;
  }

  function persist(data: Record<string, number>): Promise<void> {
    const snapshot = { ...data };
    writeQueue = writeQueue
      .catch(() => undefined)
      .then(async () => {
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        const temporary = `${filePath}.${process.pid}.tmp`;
        await fs.writeFile(temporary, `${JSON.stringify(snapshot)}\n`, "utf8");
        await fs.rename(temporary, filePath);
      })
      .catch((error) => {
        console.error("[ghpvc] Could not write local counter file.", error);
      });
    return writeQueue;
  }

  return {
    backend: "file",
    persistent: true,
    async increment(username) {
      const data = await load();
      const next = readCount(data, username) + 1;
      data[username] = next;
      await persist(data);
      return next;
    },
    async get(username) {
      const data = await load();
      return readCount(data, username);
    },
    async getMany(usernames) {
      const data = await load();
      return Object.fromEntries(usernames.map((username) => [username, readCount(data, username)]));
    },
  };
}

type UpstashConfig = {
  url: string;
  token: string;
};

function getUpstashConfig(): UpstashConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

function createUpstashBackend(config: UpstashConfig): Backend {
  async function command<T>(parts: Array<string | number>): Promise<T> {
    const response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parts),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      throw new Error(`Upstash request failed with status ${response.status}.`);
    }

    const payload = (await response.json()) as { result?: T; error?: string };
    if (payload.error) {
      throw new Error(payload.error);
    }
    return payload.result as T;
  }

  return {
    backend: "upstash",
    persistent: true,
    async increment(username) {
      const result = await command<number>(["INCR", keyFor(username)]);
      return Number(result);
    },
    async get(username) {
      const result = await command<string | null>(["GET", keyFor(username)]);
      return Number(result ?? 0);
    },
    async getMany(usernames) {
      if (usernames.length === 0) return {};
      const result = await command<Array<string | null>>([
        "MGET",
        ...usernames.map((username) => keyFor(username)),
      ]);
      return Object.fromEntries(
        usernames.map((username, index) => [username, Number(result[index] ?? 0)]),
      );
    },
  };
}

export class CounterStore {
  private readonly primary: Backend;
  private readonly fallback: Backend;
  private degraded = false;

  constructor(primary: Backend) {
    this.primary = primary;
    this.fallback = createMemoryBackend();
  }

  status(): StoreStatus {
    if (this.degraded) {
      return { backend: "memory", persistent: false };
    }
    return { backend: this.primary.backend, persistent: this.primary.persistent };
  }

  private degrade(action: string, error: unknown): void {
    if (!this.degraded) {
      console.error(`[ghpvc] ${action} failed. Falling back to in-memory counts.`, error);
    }
    this.degraded = true;
  }

  async increment(username: string): Promise<number> {
    try {
      const value = await this.primary.increment(username);
      this.degraded = false;
      return value;
    } catch (error) {
      this.degrade("Increment", error);
      return this.fallback.increment(username);
    }
  }

  async get(username: string): Promise<number> {
    try {
      const value = await this.primary.get(username);
      this.degraded = false;
      return value;
    } catch (error) {
      this.degrade("Read", error);
      return this.fallback.get(username);
    }
  }

  async getMany(usernames: string[]): Promise<Record<string, number>> {
    try {
      const value = await this.primary.getMany(usernames);
      this.degraded = false;
      return value;
    } catch (error) {
      this.degrade("Batch read", error);
      return this.fallback.getMany(usernames);
    }
  }
}

function createStore(): CounterStore {
  const upstash = getUpstashConfig();
  if (upstash) {
    return new CounterStore(createUpstashBackend(upstash));
  }

  if (!process.env.VERCEL) {
    const filePath = path.resolve(
      process.env.GHPVC_DATA_FILE || path.join(process.cwd(), ".data", "views.json"),
    );
    return new CounterStore(createFileBackend(filePath));
  }

  return new CounterStore(createMemoryBackend());
}

const globalForStore = globalThis as typeof globalThis & {
  __ghpvcCounterStore?: CounterStore;
};

export function getCounterStore(): CounterStore {
  if (!globalForStore.__ghpvcCounterStore) {
    globalForStore.__ghpvcCounterStore = createStore();
  }
  return globalForStore.__ghpvcCounterStore;
}
