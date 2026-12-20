"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Link2,
  Mail,
  Plus,
  ShieldCheck,
  LockKeyhole,
} from "lucide-react";
import { Footer, Header } from "./header";
import { SantaHomepage } from "./santa-homepage";
import { WishLetter } from "./wish-letter";
import { GiftDrawer } from "./gift-drawer";
import { Studio } from "./studio";
import { Simulator } from "./simulator";
import { XLogo } from "./icons";
import {
  MAX_WISH_INR,
  MONTHLY_WISH_MESSAGE,
  wishAmountStatus,
  wishMonth,
} from "@/lib/wish-policy";
import { money } from "@/lib/config";
import type {
  BrowseWishes,
  Gift as GiftType,
  PublicWishlist,
} from "@/lib/types";
export function Experience({
  initial,
  initialBrowse,
  mode = "home",
  dev = false,
  owner = false,
}: {
  initial: PublicWishlist;
  initialBrowse?: BrowseWishes;
  mode?: "home" | "wishlist" | "dashboard";
  dev?: boolean;
  owner?: boolean;
}) {
  const [wishlist, setWishlist] = useState(initial),
    [gift, setGift] = useState<GiftType | null>(null),
    [studio, setStudio] = useState(false),
    [shareItem, setShareItem] = useState<GiftType | null>(null),
    [filter, setFilter] = useState("all"),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("gift");
    if (wanted)
      setGift(initial.items.find((item) => item.id === wanted) || null);
  }, [initial]);
  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/wishlists/${initial.username}`, {
        cache: "no-store",
      });
      if (r.ok) setWishlist(await r.json());
    } catch {}
  }, [initial.username]);
  useEffect(() => {
    if (mode === "home") return;
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 4000);
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh, mode]);
  const closeGift = useCallback(() => setGift(null), []),
    closeStudio = useCallback(() => setStudio(false), []);
  const [shareOwner, setShareOwner] = useState<PublicWishlist | null>(null);
  const [shareUsername, setShareUsername] = useState<string | null>(null);
  const [shareError, setShareError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (active)
          setShareUsername(data.user?.verified ? data.user.username : null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const openShare = async (item?: GiftType, owner?: PublicWishlist) => {
    const target = owner || wishlist;
    if (shareUsername !== target.username) return;
    setShareError("");
    try {
      const params = new URLSearchParams({ username: target.username });
      if (item) params.set("itemId", item.id);
      const response = await fetch(`/api/share?${params}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Sign in to share your own wish.");
      const owned: PublicWishlist = await response.json();
      setShareOwner(owned);
      setShareItem(
        item ? owned.items.find((value) => value.id === item.id) || null : null,
      );
      setStudio(true);
    } catch (error) {
      setShareError((error as Error).message);
    }
  };
  const sum = wishlist.items.reduce((a, i) => a + i.fundedInr, 0);
  const souls = wishlist.items.reduce((a, i) => a + i.contributions.length, 0);
  const fulfilled = wishlist.items.filter(
    (i) => i.state === "FUNDED_LOCKED",
  ).length;
  const visible = wishlist.items.filter(
    (i) =>
      filter === "all" ||
      (filter === "active"
        ? i.state === "ACTIVE" && !i.manualLocked
        : i.state === "FUNDED_LOCKED"),
  );
  if (mode === "home") {
    return (
      <div className="santa-home">
        <a className="post-office-skip" href="#main-content">
          Skip to content
        </a>
        <Header festive />
        <SantaHomepage
          initialBrowse={initialBrowse}
          shareUsername={shareUsername}
          onGift={setGift}
          onShare={openShare}
        />
        {shareError && <p role="alert">{shareError}</p>}
        <Footer festive />
        <GiftDrawer item={gift} onClose={closeGift} />
        <Studio
          open={studio}
          onClose={closeStudio}
          wishlist={shareOwner || wishlist}
          item={shareItem}
        />
        {dev && <Simulator wishlist={wishlist} onUpdate={refresh} />}
      </div>
    );
  }
  return (
    <div className="santa-home santa-wishlist">
      <Header active="wishlist" festive />
      <main id="main-content">
        <section className="profile-section">
          <div className="profile-top">
            <Link href="/" className="breadcrumb">
              THE CHRISTMAS POST OFFICE /{" "}
              {mode === "dashboard" ? "YOUR POST OFFICE" : "A SPECIAL DELIVERY"}
            </Link>
            <span className="profile-season">
              <span className="live-dot" /> THE 2026 GIVING SEASON
            </span>
          </div>
          <div className="profile-main">
            <div className="profile-avatar">
              {wishlist.avatar}
              <span>
                <Mail size={15} />
              </span>
            </div>
            <div className="profile-copy">
              <div className="profile-handle">
                @{wishlist.username} <ShieldCheck size={15} />
              </div>
              <h1>
                {mode === "dashboard" ? (
                  "Your Christmas post office."
                ) : (
                  <>
                    {wishlist.name.split(" ")[0]}’s Christmas <em>wishlist.</em>
                  </>
                )}
              </h1>
              <p>{wishlist.bio}</p>
            </div>
            {shareUsername === wishlist.username && (
              <div className="profile-actions">
                <button className="btn btn-red" onClick={() => openShare()}>
                  <XLogo /> Generate X postcard <ArrowUpRight size={16} />
                </button>
                <button
                  className="text-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        `${window.location.origin}/${wishlist.username}`,
                      );
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={14} /> : <Link2 size={14} />}{" "}
                  {copied ? "Wishlist link copied" : "Copy wishlist link"}
                </button>
              </div>
            )}
          </div>
          {shareError && <p role="alert">{shareError}</p>}
          <div className="profile-stats">
            <div>
              <b>{money(sum)}</b>
              <span>RECEIVED IN GIFT CARDS</span>
            </div>
            <div>
              <b>{souls}</b>
              <span>SECRET SANTAS</span>
            </div>
            <div>
              <b>
                {fulfilled}
                <small> / {wishlist.items.length}</small>
              </b>
              <span>WISHES GRANTED</span>
            </div>
            <p>
              <ShieldCheck size={18} />
              Amazon.in e-gift cards.
              <br />
              Private email delivery.
            </p>
          </div>
        </section>
        {mode === "dashboard" && owner && (
          <OwnerControls wishlist={wishlist} refresh={refresh} />
        )}
        <section className="wishes-section" id="wishlists">
          <div className="section-heading">
            <div>
              <div className="eyebrow section-eyebrow">
                <span>
                  <Mail size={15} />
                </span>{" "}
                LETTERS TO SANTA
              </div>
              <h2>
                {mode === "dashboard"
                  ? "Your wish"
                  : `${wishlist.name.split(" ")[0]}’s wish`}{" "}
                <em>letters.</em>
              </h2>
            </div>
            <span className="collection-count">
              {wishlist.items.length} LETTERS IN THIS POSTBOX
            </span>
          </div>
          <div className="collection-toolbar">
            <div className="filter-tabs">
              <button
                aria-pressed={filter === "all"}
                className={filter === "all" ? "active" : ""}
                onClick={() => setFilter("all")}
              >
                All wishes <span>{wishlist.items.length}</span>
              </button>
              <button
                aria-pressed={filter === "active"}
                className={filter === "active" ? "active" : ""}
                onClick={() => setFilter("active")}
              >
                Open wishes{" "}
                <span>
                  {
                    wishlist.items.filter(
                      (i) => i.state === "ACTIVE" && !i.manualLocked,
                    ).length
                  }
                </span>
              </button>
              <button
                aria-pressed={filter === "funded"}
                className={filter === "funded" ? "active" : ""}
                onClick={() => setFilter("funded")}
              >
                Granted <span>{fulfilled}</span>
              </button>
            </div>
            <span className="live-updates">
              <span className="live-dot" /> FUNDING UPDATES AUTOMATICALLY
            </span>
          </div>
          <div className="christmas-letter-grid">
            {visible.map((item) => (
              <WishLetter
                key={item.id}
                item={item}
                wishlist={wishlist}
                canShare={shareUsername === wishlist.username}
                onGift={setGift}
                onShare={openShare}
              />
            ))}
            {!visible.length && (
              <div className="empty-state">
                <Mail size={32} />
                <h3>Your postbox is waiting.</h3>
                <p>
                  {mode === "dashboard"
                    ? "Write your first wish to fill your postbox."
                    : "No wishes in this collection just yet."}
                </p>
              </div>
            )}
          </div>
          <div className="collection-footnote">
            <ShieldCheck size={14} />
            <p>
              Gift cards are purchased on Amazon.in. We forward verified gift
              emails to the owner’s private inbox.
            </p>
            <span>NO FEES. ALWAYS.</span>
          </div>
        </section>
      </main>
      <Footer festive />
      <GiftDrawer item={gift} onClose={closeGift} />
      <Studio
        open={studio}
        onClose={closeStudio}
        wishlist={shareOwner || wishlist}
        item={shareItem}
      />
      {dev && <Simulator wishlist={wishlist} onUpdate={refresh} />}
    </div>
  );
}
import { Modal } from "./modal";
function OwnerControls({
  wishlist,
  refresh,
}: {
  wishlist: PublicWishlist;
  refresh: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [history, setHistory] = useState(false);
  const [wishAmount, setWishAmount] = useState(0);
  const month = wishMonth();
  const usedMonth = wishlist.items.some((item) => {
    const created = new Date(item.createdAt);
    return created >= month.start && created < month.end;
  });
  const close = useCallback(() => setOpen(false), []);
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, targetInr: Number(data.targetInr) }),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      await refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function toggle(item: GiftType) {
    let targetInr = item.targetInr;
    if (item.state === "FUNDED_LOCKED") {
      const input = window.prompt(
        `Set a new target above ${money(item.fundedInr)} to reopen this gift.`,
        String(item.fundedInr + 1000),
      );
      if (input === null) return;
      targetInr = Number(input);
    }
    setError("");
    try {
      const r = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualLocked:
            item.state === "FUNDED_LOCKED" ? false : !item.manualLocked,
          targetInr,
        }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="owner-controls">
      <div className="owner-toolbar">
        <div>
          <ShieldCheck size={18} />
          <span>YOUR PRIVATE POST OFFICE</span>
        </div>
        <button
          className="text-btn"
          onClick={async () => {
            await fetch("/api/auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "logout" }),
            });
            window.location.href = "/";
          }}
        >
          Sign out
        </button>
        <button
          className="btn btn-dark-outline"
          onClick={() => setHistory(!history)}
        >
          {history ? "Hide gift history" : "Gift history"} <Mail size={15} />
        </button>
        <button className="btn btn-red" onClick={() => setOpen(true)}>
          Write a wish <Plus size={16} />
        </button>
      </div>
      <div className="manage-row">
        {wishlist.items.map((item) => (
          <button key={item.id} onClick={() => toggle(item)}>
            <LockKeyhole size={12} />
            {item.title.slice(0, 24)}…{" "}
            <b>
              {item.state === "FUNDED_LOCKED"
                ? "Reopen"
                : item.manualLocked
                  ? "Resume"
                  : "Pause"}
            </b>
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {history && (
        <div className="private-history">
          <h3>Your gift delivery history</h3>
          <p className="muted">
            Verified gifts forwarded to your private inbox. Sandbox deliveries
            use a simulated sink.
          </p>
          {wishlist.items.flatMap((i) =>
            i.contributions.map((c) => (
              <div className="history-entry" key={c.id}>
                <span>
                  <ShieldCheck size={14} />
                  {c.senderAlias}
                </span>
                <span>{i.title}</span>
                <b>{money(c.amountInr)}</b>
                <small>
                  {new Date(c.receivedAt).toLocaleDateString("en-IN")} · Relayed{" "}
                  {c.overfunded ? "· Bonus" : ""}
                </small>
              </div>
            )),
          )}
        </div>
      )}
      <Modal open={open} onClose={close} title="What would make your day?" wide>
        <p className="modal-subtitle">
          One wish per calendar month (India time), up to ₹5,000. Make it one
          that matters.
        </p>
        {usedMonth ? (
          <p className="wish-status" role="status">
            {MONTHLY_WISH_MESSAGE}
          </p>
        ) : (
          <form onSubmit={add} className="add-form">
            <label className="field">
              Give your wish a name
              <input
                required
                name="title"
                maxLength={90}
                minLength={3}
                placeholder="A mechanical keyboard for my desk"
              />
            </label>
            <div className="form-row">
              <label className="field">
                Target amount (₹)
                <input
                  required
                  type="number"
                  name="targetInr"
                  min="1"
                  max={MAX_WISH_INR}
                  step="1"
                  value={wishAmount || ""}
                  onChange={(e) => setWishAmount(Number(e.target.value))}
                  aria-describedby="wish-amount-status"
                  placeholder="4999"
                />
              </label>
              <label className="field">
                Category
                <input
                  name="category"
                  required
                  maxLength={40}
                  placeholder="THE DESK UPGRADE"
                />
              </label>
            </div>
            <p
              id="wish-amount-status"
              className="wish-status"
              role="status"
              aria-live="polite"
              key={wishAmountStatus(wishAmount)}
            >
              {wishAmountStatus(wishAmount)}
            </p>
            <label className="field">
              Product image link
              <input
                required
                type="url"
                name="imageUrl"
                placeholder="Paste a direct image link (PNG, WebP, GIF, AVIF or JPG)"
              />
            </label>
            <p className="muted">
              Copy the image address, rather than the product page address. We
              convert supported images automatically; no JPG conversion needed.
            </p>
            <label className="field">
              Amazon.in product link
              <input
                required
                type="url"
                name="amazonUrl"
                placeholder="https://www.amazon.in/…"
              />
            </label>
            <label className="field">
              Why are you wishing for this?
              <textarea
                required
                name="note"
                maxLength={300}
                minLength={3}
                placeholder="Tell your Secret Santas why this matters to you…"
                aria-describedby="public-letter-hint"
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button
              disabled={
                busy ||
                wishAmount < 1 ||
                wishAmount > MAX_WISH_INR ||
                !Number.isInteger(wishAmount)
              }
              className="btn btn-red full"
            >
              {busy ? "Posting your wish…" : "Add to my wishlist"}
              <ArrowUpRight size={16} />
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
