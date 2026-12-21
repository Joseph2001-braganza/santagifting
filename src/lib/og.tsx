import { imageWork, ImageBusyError } from "./image-work";
import { hash } from "./crypto";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PublicWishlist, Gift } from "./types";
import { brand, money } from "./config";
import { postcardPhoto } from "./images";
async function renderPostcard(
  w: PublicWishlist,
  item: Gift | undefined,
  request: Request,
) {
  const params = new URL(request.url).searchParams;
  const portrait = params.get("format") === "portrait";
  const milestone = params.get("template") === "milestone";
  const featured = item || w.items[0];
  const width = portrait ? 1080 : 1200,
    height = portrait ? 1350 : 630;
  const [font, italic, ui, mono] = await Promise.all([
    readFile(path.join(process.cwd(), "public/fonts/serif.woff")),
    readFile(path.join(process.cwd(), "public/fonts/serif-italic.woff")),
    readFile(path.join(process.cwd(), "public/fonts/sans.ttf")),
    readFile(path.join(process.cwd(), "public/fonts/mono.ttf")),
  ]);
  const funded = item
    ? item.fundedInr
    : w.items.reduce((a, i) => a + i.fundedInr, 0);
  const target = item
    ? item.targetInr
    : w.items.reduce((a, i) => a + i.targetInr, 0);
  const percentage = target
    ? Math.min(100, Math.round((funded / target) * 100))
    : 0;
  const count = item
    ? item.contributions.length
    : w.items.reduce((a, i) => a + i.contributions.length, 0);
  const src = await postcardPhoto(featured?.imageUrl || "");
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#0b100c",
        padding: portrait ? "95px 65px" : "49px 60px",
        flexDirection: "column",
        color: "#f6f0e4",
        fontFamily: "UI",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: portrait ? 62 : 28,
        }}
      >
        <span style={{ fontFamily: "Editorial", fontSize: 34 }}>
          ✉ SleighMail
        </span>
        <span style={{ fontSize: 13, letterSpacing: 4, color: "#9bab89" }}>
          A LITTLE WISH. A LITTLE MAGIC.
        </span>
      </div>
      <div
        style={{
          display: "flex",
          background: "#faf6ee",
          borderRadius: 7,
          padding: portrait ? 45 : 35,
          flex: 1,
          color: "#283321",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 35 : 40,
          boxShadow: "0 15px 50px #00000044",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div
            style={{
              display: "flex",
              gap: 14,
              alignItems: "center",
              marginBottom: portrait ? 32 : 19,
            }}
          >
            <div
              style={{
                display: "flex",
                width: 49,
                height: 49,
                borderRadius: 30,
                background: "#c7d2b7",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
              }}
            >
              {w.avatar}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span style={{ fontSize: 16 }}>{w.name}</span>
              <span style={{ fontSize: 12, color: "#7b8a6a" }}>
                @{w.username}
              </span>
            </div>
          </div>
          <span
            style={{
              fontSize: 10,
              letterSpacing: 3,
              color: "#8b9777",
              marginBottom: 14,
            }}
          >
            {milestone
              ? "LITTLE KINDNESSES, ADDING UP"
              : "THE SECRET SANTA WISHLIST"}
          </span>
          <div
            style={{
              display: "flex",
              fontFamily: "Editorial",
              fontSize: portrait ? 79 : 58,
              lineHeight: 1.04,
              marginBottom: 19,
            }}
          >
            {milestone
              ? `${money(funded)} of kindness. And counting.`
              : item
                ? item.title
                : "Little wishes. Real joy."}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "EditorialItalic",
              fontStyle: "italic",
              fontSize: portrait ? 36 : 27,
              color: "#7d8d65",
              marginBottom: portrait ? 30 : 25,
            }}
          >
            {milestone
              ? "Every little bit makes a little magic."
              : "Be someone’s little miracle."}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              marginTop: "auto",
            }}
          >
            <span style={{ fontFamily: "Mono", fontSize: portrait ? 30 : 24 }}>
              {money(funded)} / {money(target)}
            </span>
            <span style={{ fontSize: 18, color: "#778962" }}>
              {percentage}%
            </span>
          </div>
          <div
            style={{
              display: "flex",
              height: 10,
              background: "#e1e5d4",
              borderRadius: 4,
              marginTop: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                width: `${Math.max(percentage, 1)}%`,
                background: "#809465",
                borderRadius: 4,
              }}
            />
          </div>
          <span style={{ fontSize: 12, color: "#899676", marginTop: 16 }}>
            {count} kind souls · Amazon-verified gifts · No fees
          </span>
        </div>
        <div
          style={{
            display: "flex",
            width: portrait ? "100%" : 380,
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            position: "relative",
            gap: 22,
          }}
        >
          {src ? (
            <img
              src={src}
              width={portrait ? 850 : 380}
              height={portrait ? 420 : 264}
              style={{ objectFit: "cover", borderRadius: 3 }}
              alt=""
            />
          ) : (
            <div
              style={{
                display: "flex",
                width: "100%",
                height: portrait ? 420 : 264,
                background: "#e1e7d6",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "Editorial",
                fontSize: 75,
                color: "#738561",
              }}
            >
              A little wish ✦
            </div>
          )}
          <div
            style={{
              display: "flex",
              border: "2px solid #bc4632",
              padding: "12px 17px",
              borderRadius: 4,
              transform: "rotate(-5deg)",
              fontSize: 12,
              letterSpacing: 2,
              color: "#bc4632",
              fontWeight: 700,
            }}
          >
            {featured?.state === "FUNDED_LOCKED"
              ? "FUNDED & LOCKED ♥"
              : "SECRET SANTA WISHLIST"}
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: portrait ? 40 : 23,
          fontSize: 12,
          color: "#788f68",
          letterSpacing: 1,
        }}
      >
        <span>
          {new URL(brand.url).host}/{w.username}
        </span>
        <span>SEND A LITTLE JOY ↗</span>
      </div>
    </div>,
    {
      width,
      height,
      fonts: [
        { name: "UI", data: ui, weight: 400, style: "normal" },
        { name: "Mono", data: mono, weight: 400, style: "normal" },
        { name: "Editorial", data: font, weight: 400, style: "normal" },
        { name: "EditorialItalic", data: italic, weight: 400, style: "italic" },
      ],
      headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
    },
  );
}

export async function postcardImage(
  w: PublicWishlist,
  item: Gift | undefined,
  request: Request,
) {
  const params = new URL(request.url).searchParams;
  const key = hash(
    JSON.stringify({
      w,
      item,
      portrait: params.get("format") === "portrait",
      milestone: params.get("template") === "milestone",
    }),
  );
  let bytes: Buffer;
  try {
    bytes = await imageWork.postcards.get(key, async () => {
      const response = await renderPostcard(w, item, request);
      // ImageResponse streams its expensive render: consume it before releasing the slot.
      return Buffer.from(await response.arrayBuffer());
    });
  } catch (error) {
    if (error instanceof ImageBusyError)
      return new Response(null, {
        status: 503,
        headers: { "Retry-After": "5" },
      });
    throw error;
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
