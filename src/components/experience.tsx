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
import { Postcard } from "./postcard";
import { GiftDrawer } from "./gift-drawer";
import { Studio } from "./studio";
import { Simulator } from "./simulator";
import { XLogo } from "./icons";
import { money } from "@/lib/config";
import type { Gift as GiftType, PublicWishlist } from "@/lib/types";
export function Experience({
  initial,
  mode = "home",
  dev = false,
  owner = false,
}: {
  initial: PublicWishlist;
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
  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/wishlists/${initial.username}`, {
        cache: "no-store",
      });
      if (r.ok) setWishlist(await r.json());
    } catch {}
  }, [initial.username]);
  useEffect(() => {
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
  }, [refresh]);
  const closeGift = useCallback(() => setGift(null), []),
    closeStudio = useCallback(() => setStudio(false), []);
  const openShare = (item?: GiftType) => {
    setShareItem(item || null);
    setStudio(true);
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
          wishlist={wishlist}
          onGift={setGift}
          onShare={openShare}
        />
        <Footer festive />
        <GiftDrawer item={gift} onClose={closeGift} />
        <Studio
          open={studio}
          onClose={closeStudio}
          wishlist={wishlist}
          item={shareItem}
        />
        {dev && <Simulator wishlist={wishlist} onUpdate={refresh} />}
      </div>
    );
  }
  return (
    <>
      <Header active="wishlist" />
      <main>
        <section className="profile-section">
          <div className="profile-top">
            <Link href="/" className="breadcrumb">
              THE LITTLE WISHLIST CLUB /{" "}
              {mode === "dashboard" ? "YOUR POST OFFICE" : "A SPECIAL DELIVERY"}
            </Link>
            <span className="profile-season">
              <span className="live-dot" /> THE 2026 GIVING SEASON
            </span>
          </div>
          <div className="profile-main">
            <div className="profile-avatar">
              {wishlist.avatar}
              <span>✦</span>
            </div>
            <div className="profile-copy">
              <div className="profile-handle">
                @{wishlist.username} <ShieldCheck size={15} />
              </div>
              <h1>
                {mode === "dashboard" ? (
                  "Your little corner of magic."
                ) : (
                  <>
                    {wishlist.name.split(" ")[0]}’s little <em>wishlist.</em>
                  </>
                )}
              </h1>
              <p>{wishlist.bio}</p>
            </div>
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
          </div>
          <div className="profile-stats">
            <div>
              <b>{money(sum)}</b>
              <span>OF LITTLE KINDNESSES</span>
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
              Every gift, Amazon-verified.
              <br />
              Every identity, yours to share.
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
                <span>✦</span> SOME THINGS THAT WOULD MAKE MY DAY
              </div>
              <h2>
                The wish <em>collection.</em>
              </h2>
            </div>
            <span className="collection-count">
              {wishlist.items.length} LITTLE WISHES, LOTS OF POTENTIAL
            </span>
          </div>
          <div className="collection-toolbar">
            <div className="filter-tabs">
              <button
                className={filter === "all" ? "active" : ""}
                onClick={() => setFilter("all")}
              >
                All wishes <span>{wishlist.items.length}</span>
              </button>
              <button
                className={filter === "active" ? "active" : ""}
                onClick={() => setFilter("active")}
              >
                A little closer{" "}
                <span>
                  {
                    wishlist.items.filter(
                      (i) => i.state === "ACTIVE" && !i.manualLocked,
                    ).length
                  }
                </span>
              </button>
              <button
                className={filter === "funded" ? "active" : ""}
                onClick={() => setFilter("funded")}
              >
                Wish granted <span>{fulfilled}</span>
              </button>
            </div>
            <span className="live-updates">
              <span className="live-dot" /> A LITTLE MORE JOY, LIVE
            </span>
          </div>
          <div className="postcard-grid">
            {visible.map((item) => (
              <Postcard
                key={item.id}
                item={item}
                index={wishlist.items.indexOf(item)}
                onGift={setGift}
                onShare={openShare}
              />
            ))}
            {!visible.length && (
              <div className="empty-state">
                <Mail size={32} />
                <h3>A little room for possibility.</h3>
                <p>
                  {mode === "dashboard"
                    ? "Add your first wish to get the magic started."
                    : "No wishes in this collection just yet."}
                </p>
              </div>
            )}
          </div>
          <div className="collection-footnote">
            <ShieldCheck size={14} />
            <p>
              Gifts go straight from Amazon to their inbox. We just deliver the
              magic.
            </p>
            <span>NO FEES. ALWAYS.</span>
          </div>
        </section>
      </main>
      <Footer />
      <GiftDrawer item={gift} onClose={closeGift} />
      <Studio
        open={studio}
        onClose={closeStudio}
        wishlist={wishlist}
        item={shareItem}
      />
      {dev && <Simulator wishlist={wishlist} onUpdate={refresh} />}
    </>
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
          Add a little wish <Plus size={16} />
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
          <h3>Delivered little kindnesses</h3>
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
          Big or small, every wish deserves a little possibility.
        </p>
        <form onSubmit={add} className="add-form">
          <label className="field">
            Give your wish a name
            <input
              required
              name="title"
              maxLength={90}
              minLength={3}
              placeholder="A little more click, a little more joy."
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
                max="1000000"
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
          <label className="field">
            Product image URL
            <input
              required
              type="url"
              name="imageUrl"
              placeholder="https://images.example.com/your-wish.jpg"
            />
          </label>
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
            Why this little wish?
            <textarea
              required
              name="note"
              maxLength={300}
              minLength={3}
              placeholder="Tell your Secret Santas a little story…"
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button disabled={busy} className="btn btn-red full">
            {busy ? "Giving your wish a home…" : "Add to my little wishlist"}
            <ArrowUpRight size={16} />
          </button>
        </form>
      </Modal>
    </div>
  );
}
