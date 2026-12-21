/** Small per-process budgets for the 512 MB web service. Queued tasks hold no decoded images. */
export class ImageBusyError extends Error {
  readonly code = "IMAGE_BUSY";
  constructor() {
    super("Image processing is busy. Please retry shortly.");
    this.name = "ImageBusyError";
  }
}
export class ImageWorkGate {
  private active = 0;
  private waiting: {
    start: () => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }[] = [];
  constructor(
    private maxQueued = 16,
    private waitMs = 15000,
  ) {}
  stats() {
    return { active: this.active, queued: this.waiting.length };
  }
  async run<T>(task: () => Promise<T>): Promise<T> {
    if (!this.active) this.active = 1;
    else {
      if (this.waiting.length >= this.maxQueued) throw new ImageBusyError();
      await new Promise<void>((resolve, reject) => {
        const entry = {
          start: resolve,
          reject,
          timer: setTimeout(() => {
            const index = this.waiting.indexOf(entry);
            if (index >= 0) this.waiting.splice(index, 1);
            reject(new ImageBusyError());
          }, this.waitMs),
        };
        this.waiting.push(entry);
      });
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) {
        clearTimeout(next.timer);
        next.start();
      } else this.active = 0;
    }
  }
}
export class ImageBufferCache {
  private entries = new Map<string, { bytes: Buffer; expires: number }>();
  private pending = new Map<string, Promise<Buffer>>();
  private bytes = 0;
  private hits = 0;
  private coalesced = 0;
  private loads = 0;
  private errors = 0;
  private gate = new ImageWorkGate();
  constructor(
    private maxBytes: number,
    private maxEntries = 16,
    private ttlMs = 600000,
  ) {}
  stats() {
    return {
      ...this.gate.stats(),
      entries: this.entries.size,
      bytes: this.bytes,
      pending: this.pending.size,
      hits: this.hits,
      coalesced: this.coalesced,
      loads: this.loads,
      errors: this.errors,
    };
  }
  private remove(key: string) {
    const entry = this.entries.get(key);
    if (entry) {
      this.bytes -= entry.bytes.length;
      this.entries.delete(key);
    }
  }
  get(key: string, load: () => Promise<Buffer>): Promise<Buffer> {
    const now = Date.now();
    for (const [name, entry] of this.entries)
      if (entry.expires <= now) this.remove(name);
    const cached = this.entries.get(key);
    if (cached) {
      this.hits++;
      this.entries.delete(key);
      this.entries.set(key, cached);
      return Promise.resolve(cached.bytes);
    }
    const existing = this.pending.get(key);
    if (existing) {
      this.coalesced++;
      return existing;
    }
    const promise = this.gate.run(async () => {
      this.loads++;
      const bytes = await load();
      if (bytes.length <= this.maxBytes) {
        while (
          this.entries.size &&
          (this.entries.size >= this.maxEntries ||
            this.bytes + bytes.length > this.maxBytes)
        )
          this.remove(this.entries.keys().next().value!);
        this.entries.set(key, { bytes, expires: Date.now() + this.ttlMs });
        this.bytes += bytes.length;
      }
      return bytes;
    });
    this.pending.set(key, promise);
    const done = () => {
      this.pending.delete(key);
    };
    void promise.then(done, () => {
      this.errors++;
      done();
    });
    return promise;
  }
}
// Routes can be compiled into different bundles; keep one budget for the Node process.
const root = globalThis as typeof globalThis & {
  sleighImageWork?: {
    transforms: ImageWorkGate;
    products: ImageBufferCache;
    postcards: ImageBufferCache;
  };
};
export const imageWork = (root.sleighImageWork ||= {
  transforms: new ImageWorkGate(),
  products: new ImageBufferCache(4 * 1024 * 1024),
  postcards: new ImageBufferCache(8 * 1024 * 1024),
});
