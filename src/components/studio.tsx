"use client";
import { useCallback, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Modal } from "./modal";
import { XLogo } from "./icons";
import type { Gift, PublicWishlist } from "@/lib/types";
import { brand, money } from "@/lib/config";
export function Studio({
  open,
  onClose,
  wishlist,
  item,
}: {
  open: boolean;
  onClose: () => void;
  wishlist: PublicWishlist;
  item?: Gift | null;
}) {
  const [template, setTemplate] = useState("ask"),
    [format, setFormat] = useState("wide"),
    [busy, setBusy] = useState(""),
    [status, setStatus] = useState("");
  const close = useCallback(onClose, [onClose]);
  const image = `/api/og/${item ? `item/${item.id}` : `wishlist/${wishlist.username}`}?v=${encodeURIComponent(item?.updatedAt || wishlist.updatedAt)}&template=${template}&format=${format}`;
  const url = new URL(
    item ? `/wish/${item.id}` : `/${wishlist.username}`,
    brand.url,
  ).href;
  const featured = item || wishlist.items[0];
  const copy =
    template === "milestone" && featured
      ? `${money(featured.fundedInr)} of kindness and counting. My ${featured.title} wish is ${Math.min(100, Math.round((featured.fundedInr / featured.targetInr) * 100))}% funded. Be a Secret Santa ✨`
      : "A little wish. A little magic. My Secret Santa wishlist is live — send an anonymous Amazon.in e-gift card and make my day ✨";
  async function exportImage(mode: string) {
    const composer = mode === "x" ? window.open("about:blank", "_blank") : null;
    if (composer) composer.opener = null;
    setBusy(mode);
    setStatus("");
    try {
      const blob = await fetch(image).then((r) => {
        if (!r.ok) throw new Error("Could not generate the postcard.");
        return r.blob();
      });
      if (mode === "copy" || mode === "x") {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
          throw new Error(
            "Image clipboard isn’t supported here. Download your postcard instead.",
          );
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        if (mode === "x" && composer) {
          composer.location.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(copy)}&url=${encodeURIComponent(url)}`;
          setStatus(
            "Postcard copied. Paste it into your X post with Ctrl+V or ⌘V.",
          );
        } else
          setStatus(
            "Postcard copied. Paste it into your post with Ctrl+V or ⌘V.",
          );
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `sleighmail-${wishlist.username}-${template}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        setStatus("Your postcard is ready to share.");
      }
    } catch (e) {
      composer?.close();
      setStatus((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Good wishes deserve a little spotlight."
      wide
    >
      <p className="modal-subtitle">
        Your wishlist, dressed for the feed. A postcard worth passing on.
      </p>
      <div className="studio-controls">
        <div className="segmented">
          <button
            onClick={() => setTemplate("ask")}
            className={template === "ask" ? "active" : ""}
          >
            <ImageIcon size={14} />
            Wishlist ask
          </button>
          <button
            onClick={() => setTemplate("milestone")}
            className={template === "milestone" ? "active" : ""}
          >
            <Sparkles size={14} />
            Live milestone
          </button>
        </div>
        <select
          aria-label="Postcard aspect ratio"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="wide">16:9 · X feed</option>
          <option value="portrait">4:5 · Portrait</option>
        </select>
      </div>
      <div
        className={`studio-preview ${format === "portrait" ? "portrait-preview" : ""}`}
      >
        <img
          src={image}
          alt={`${wishlist.name}’s shareable ${template} postcard`}
        />
      </div>
      <div className="studio-caption">
        <span className="live-dot" /> LIVE PROGRESS, BEAUTIFULLY WRAPPED{" "}
        <span>
          PNG · {format === "portrait" ? "1080 × 1350" : "1200 × 630"}
        </span>
      </div>
      <div className="studio-actions">
        <button
          className="btn btn-outline"
          disabled={!!busy}
          onClick={() => exportImage("copy")}
        >
          {busy === "copy" ? (
            <Loader2 className="spin" size={16} />
          ) : (
            <Copy size={16} />
          )}
          Copy image
        </button>
        <button
          className="btn btn-outline"
          disabled={!!busy}
          onClick={() => exportImage("download")}
        >
          {busy === "download" ? (
            <Loader2 className="spin" size={16} />
          ) : (
            <Download size={16} />
          )}
          Download PNG
        </button>
        <button
          className="btn btn-red"
          disabled={!!busy}
          onClick={() => exportImage("x")}
        >
          <XLogo />
          {busy === "x" ? "Preparing postcard…" : "Copy postcard & open X"}{" "}
          <ArrowUpRight size={15} />
        </button>
      </div>
      <p className="studio-feedback">
        To include the postcard on X, choose Copy image and paste it into your
        post, or download the PNG and attach it. Opening X adds your text and
        link.
      </p>
      {status && (
        <p role="status" className="studio-feedback">
          <Check size={14} />
          {status}
        </p>
      )}
    </Modal>
  );
}
