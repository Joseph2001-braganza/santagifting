# Memory investigation — 21 December 2026

The owner reported 100% memory around noon on Render. Historical authenticated metrics and event logs were unavailable during this investigation, so the precise production trigger, request volume, restart history, and OOM status could not be confirmed. Do not present the following local reproduction as proof of that historical incident.

## Reproduced application issue

Commit `831ac9c` introduced runtime product image conversion. Image conversion had no application concurrency limit, simultaneous cache misses repeated the same downloads and conversions, and Sharp retained its default native operation cache/thread configuration. Social postcard generation also rendered each request separately. The Blueprint declares a 512 MB web instance.

The 5 MB compressed download limit does not bound decoded image memory. An allowed 4000 × 4000 RGBA image can represent approximately 64 MB of pixels before processing overhead. Native buffers can keep process RSS elevated even after JavaScript garbage collection; that is not by itself proof of a JavaScript leak.

## Local reproduction

A synthetic 4000 × 4000 RGBA PNG was generated with Sharp. Its compressed size was 318,635 bytes. A fresh Node process imported `jpegImage`, loaded that file, sampled RSS every 5 ms, and executed three sequential bursts of 12 simultaneous conversions, with JavaScript GC between bursts. Both runs used the same local macOS machine and workload.

| Image-processing process RSS | Before | After |
| --- | ---: | ---: |
| Baseline | 93 MiB | 101 MiB |
| Sampled peak | 388 MiB | 136 MiB |
| After work / GC | 388 MiB | 117 MiB |
| Total duration, 36 conversions | 1,069 ms | 3,539 ms |

This isolates image processing, excluding the Next.js server, Prisma and postcard renderer. It demonstrates reproducible memory amplification and a memory/throughput tradeoff; it is not a production sizing guarantee. In a separate local production-server check, 12 simultaneous landscape postcard requests and a portrait render returned valid PNGs. The Node server used approximately 253 MiB afterward (153 MiB at startup).

## Changes

- One native JPEG conversion at a time, with bounded and expiring queues.
- One product download/conversion pipeline at a time; duplicate in-flight image requests share the result.
- One postcard render at a time, held until the PNG stream has finished rendering. Duplicate requests share the same result.
- Byte budgets: 4 MiB of converted product images and 8 MiB of rendered postcards; maximum 16 entries per cache. Expired entries are pruned on access.
- Disable Sharp's native operation cache and use one libvips thread per image. Existing image format, input size, pixel count, DNS/IP, HTTPS and timeout protections remain.
- Aggregate `runtime_memory` logs at startup and every 60 seconds, including RSS, JS heap, native/external buffers, queue/cache sizes, and cumulative cache hits/coalesced requests/loads/errors. No URLs, email addresses, gift identifiers or message content are logged.
- No hosting plan or billing changes.

## Follow-up in Render

After the new deployment, open the web service's Logs and filter for `runtime_memory`. Compare rising RSS with heap/external buffers, image load counts, queue depth and HTTP request volume. Check Events and Logs for OOM, exit 137 or restarts if another spike occurs. These samples start after deployment and cannot recover the missing noon history. A hard kill between samples can still be missed by the application logger.

References: [Render metrics](https://render.com/docs/service-metrics), [Sharp memory/cache/thread controls](https://sharp.pixelplumbing.com/api-utility/), [Sharp Linux allocator notes](https://sharp.pixelplumbing.com/install/#linux-memory-allocator).
