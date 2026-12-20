"use client";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Share2,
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
  const [nativeSupported, setNativeSupported] = useState(false);
  const [prepared, setPrepared] = useState<{
    image: string;
    file: File;
  } | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const probe = new File([], "postcard.png", { type: "image/png" });
    const supported =
      !!navigator.share && !!navigator.canShare?.({ files: [probe] });
    setNativeSupported(supported);
    setPrepared(null);
    if (supported) {
      fetch(image, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Image unavailable");
          const blob = await response.blob();
          if (controller.signal.aborted) return;
          const file = new File([blob], `sleighmail-${wishlist.username}.png`, {
            type: "image/png",
          });
          if (!navigator.canShare({ files: [file] })) {
            setNativeSupported(false);
            return;
          }
          setPrepared({ image, file });
        })
        .catch(() => {
          if (!controller.signal.aborted) setNativeSupported(false);
        });
    }
    return () => controller.abort();
  }, [open, image, wishlist.username]);
  const featured = item || wishlist.items[0];
  const copy =
    template === "milestone" && featured
      ? `${money(featured.fundedInr)} of kindness and counting. My ${featured.title} wish is ${Math.min(100, Math.round((featured.fundedInr / featured.targetInr) * 100))}% funded. Be a Secret Santa ✨`
      : "A little wish. A little magic. My Secret Santa wishlist is live — send an anonymous Amazon.in e-gift card and make my day ✨";
  async function sharePostcard() {
    if (
      !prepared ||
      prepared.image !== image ||
      !navigator.canShare?.({ files: [prepared.file] })
    )
      return;
    setBusy("share");
    setStatus("");
    try {
      // The file is prepared ahead of time so share() runs during the user's click.
      await navigator.share({
        files: [prepared.file],
        title: "My Christmas wish",
        text: `${copy} ${url}`,
      });
      setStatus("Postcard handed to your selected app. Finish sharing there.");
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setStatus(
          "Sharing is unavailable here. Copy the image or download the PNG instead.",
        );
    } finally {
      setBusy("");
    }
  }
  async function exportImage(mode: string) {
    setBusy(mode);
    setStatus("");
    try {
      const imageBlob = fetch(image).then((response) => {
        if (!response.ok) throw new Error("Could not generate the postcard.");
        return response.blob();
      });
      if (mode === "copy") {
        if (
          !navigator.clipboard?.write ||
          typeof ClipboardItem === "undefined"
        ) {
          void imageBlob.catch(() => {});
          throw new Error(
            "Image copying is unavailable. Download the PNG, then attach it in X.",
          );
        }
        // Request clipboard access during the click, before awaiting the image.
        // Keep this tab focused; opening another tab first makes Chrome reject it.
        const clipboardItem = new ClipboardItem({ "image/png": imageBlob });
        await navigator.clipboard.write([clipboardItem]);
        setStatus(
          "Image copied. Click Open X, then paste with ⌘V (Mac) or Ctrl+V (Windows).",
        );
      } else {
        const blob = await imageBlob;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `sleighmail-${wishlist.username}-${template}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        setStatus("Your postcard is ready to share.");
      }
    } catch (e) {
      const error = e as Error;
      setStatus(
        error.name === "NotAllowedError"
          ? "Your browser blocked image copying. Allow clipboard access for this site, or download the PNG and attach it in X."
          : error.message,
      );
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
        {nativeSupported && (
          <button
            className="btn btn-red"
            disabled={!!busy || prepared?.image !== image}
            onClick={sharePostcard}
          >
            <Share2 size={16} />
            {prepared?.image !== image
              ? "Preparing postcard…"
              : "Share postcard"}
          </button>
        )}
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
        <a
          className="btn btn-red"
          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(copy)}&url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <XLogo />
          Open X <ArrowUpRight size={15} />
        </a>
      </div>
      <p className="studio-feedback">
        {nativeSupported
          ? "Tap Share postcard and choose X from your device’s share menu. Available apps depend on your device. "
          : ""}
        Alternatively, copy the image, open X and paste it with ⌘V or Ctrl+V, or
        download the PNG and attach it using X’s photo button.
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
