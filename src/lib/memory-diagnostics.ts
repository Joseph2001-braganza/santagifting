import { imageWork } from "./image-work";
const root = globalThis as typeof globalThis & {
  sleighMemoryTimer?: ReturnType<typeof setInterval>;
};
export function startMemoryDiagnostics() {
  if (root.sleighMemoryTimer) return;
  const sample = () => {
    const usage = process.memoryUsage();
    const mib = (value: number) => Math.round(value / 1024 / 1024);
    // Aggregate process data only. No emails, image URLs, gift IDs or message bodies.
    console.info(
      JSON.stringify({
        event: "runtime_memory",
        timestamp: new Date().toISOString(),
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime()),
        rssMiB: mib(usage.rss),
        heapUsedMiB: mib(usage.heapUsed),
        externalMiB: mib(usage.external),
        arrayBuffersMiB: mib(usage.arrayBuffers),
        imageTransforms: imageWork.transforms.stats(),
        productImages: imageWork.products.stats(),
        postcards: imageWork.postcards.stats(),
      }),
    );
  };
  sample();
  root.sleighMemoryTimer = setInterval(sample, 60000);
  root.sleighMemoryTimer.unref();
}
