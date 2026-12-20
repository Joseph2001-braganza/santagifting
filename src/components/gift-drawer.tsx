"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Modal } from "./modal";
import { MAX_WISH_INR, wishAmountStatus } from "@/lib/wish-policy";
import { giftStatusLabel } from "@/lib/gift-status";
import { money } from "@/lib/config";
import type { Gift } from "@/lib/types";
type Session = {
  user: { name: string; username: string; verified: boolean } | null;
  giftingLive: boolean;
};
export function GiftDrawer({
  item,
  onClose,
}: {
  item: Gift | null;
  onClose: () => void;
}) {
  const [step, setStep] = useState(1),
    [amount, setAmount] = useState(500),
    [session, setSession] = useState<Session | null>(null),
    [relay, setRelay] = useState(""),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false),
    [busy, setBusy] = useState(false),
    [anonymous, setAnonymous] = useState(true),
    [publicNote, setPublicNote] = useState(""),
    [giftId, setGiftId] = useState(""),
    [status, setStatus] = useState("AWAITING_EMAIL");
  const request = useRef({ signature: "", key: "" });
  const close = useCallback(onClose, [onClose]);
  useEffect(() => {
    const controller = new AbortController();
    setStep(1);
    setRelay("");
    setError("");
    setCopied(false);
    setSession(null);
    setGiftId("");
    setBusy(false);
    setAnonymous(true);
    setPublicNote("");
    request.current = { signature: "", key: "" };
    if (!item) return;
    setAmount(Math.min(500, Math.max(1, item.targetInr - item.fundedInr)));
    fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Couldn’t check sign-in. Please reopen this letter.");
        const data = await response.json();
        if (!controller.signal.aborted) setSession(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [item?.id]);
  useEffect(() => {
    if (!giftId || !item) return;
    const controller = new AbortController();
    const poll = async () => {
      try {
        const r = await fetch(`/api/gifts/${giftId}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (r.ok && !controller.signal.aborted) {
          const b = await r.json();
          setStatus(b.status);
        }
      } catch {}
    };
    void poll();
    const timer = setInterval(poll, 8000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [giftId, item?.id]);
  async function prepare() {
    if (!item || !session?.user?.verified || busy) return;
    setError("");
    if (!session.giftingLive) {
      setStep(2);
      return;
    }
    setBusy(true);
    const signature = JSON.stringify([item.id, amount, anonymous, publicNote]);
    if (request.current.signature !== signature)
      request.current = { signature, key: crypto.randomUUID() };
    try {
      const r = await fetch("/api/gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          amountInr: amount,
          anonymous,
          publicNote,
          requestKey: request.current.key,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Couldn’t prepare this gift.");
      setRelay(data.email);
      setGiftId(data.id);
      setStatus(data.status);
      setStep(2);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const remaining = item ? Math.max(0, item.targetInr - item.fundedInr) : 0;
  const invalid =
    amount < 1 || amount > MAX_WISH_INR || !Number.isInteger(amount);
  const next = item
    ? `/wish/${encodeURIComponent(item.id)}?gift=${encodeURIComponent(item.id)}`
    : "/dashboard";
  const authHref = `/auth?mode=login&next=${encodeURIComponent(next)}`;
  return (
    <Modal
      open={!!item}
      onClose={close}
      title={
        step === 1
          ? "Send something they’ll use."
          : step === 2
            ? "Your gift, addressed."
            : "Before you send."
      }
      drawer
    >
      <div className="steps">
        {[1, 2, 3].map((n) => (
          <span key={n} className={step >= n ? "current" : ""}>
            {step > n ? <Check size={13} /> : n}
            <i>{["Choose", "Send", "Delivery notes"][n - 1]}</i>
          </span>
        ))}
      </div>
      {item && (
        <>
          <div className="drawer-item">
            <img src={item.imageUrl} alt="" />
            <div>
              <small>A WISH FOR {money(item.targetInr)}</small>
              <strong>{item.title}</strong>
            </div>
          </div>
          {session && !session.giftingLive && (
            <p className="wish-status" role="status">
              🛷 Email delivery is in preview. Explore this flow, but don’t buy
              an Amazon gift card yet.
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {step === 1 && (
            <>
              <p className="drawer-copy">
                Choose an amount. Sign in with a verified inbox before getting
                this gift’s relay address.
              </p>
              <div className="remaining">
                <span>Still needed for this wish</span>
                <strong>{money(remaining)}</strong>
              </div>
              <div className="amount-grid">
                {[250, 500, 1000].map((n) => (
                  <button
                    className={amount === n ? "amount active" : "amount"}
                    disabled={busy}
                    onClick={() => setAmount(n)}
                    key={n}
                  >
                    {money(n)}
                  </button>
                ))}
                <button
                  className={amount === remaining ? "amount active" : "amount"}
                  disabled={busy || remaining > MAX_WISH_INR || !remaining}
                  onClick={() => setAmount(remaining)}
                >
                  Finish this gift <span>{money(remaining)}</span>
                </button>
              </div>
              <label className="field">
                Or choose your own amount
                <div className="currency-input">
                  <span>₹</span>
                  <input
                    aria-label="Gift amount"
                    type="number"
                    min="1"
                    max={MAX_WISH_INR}
                    step="1"
                    disabled={busy}
                    aria-describedby="gift-amount-status"
                    value={amount || ""}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                </div>
              </label>
              <p
                id="gift-amount-status"
                className="wish-status"
                role="status"
                aria-live="polite"
                key={wishAmountStatus(amount)}
              >
                {wishAmountStatus(amount)}
              </p>
              {session?.user?.verified && (
                <>
                  <label className="gift-anonymous">
                    <input
                      type="checkbox"
                      checked={anonymous}
                      disabled={busy}
                      onChange={(e) => setAnonymous(e.target.checked)}
                    />
                    Show “Secret Santa” on the public wishlist
                  </label>
                  <label className="field">
                    A public note (optional)
                    <textarea
                      maxLength={300}
                      value={publicNote}
                      disabled={busy}
                      onChange={(e) => setPublicNote(e.target.value)}
                      placeholder="Something you’re happy for everyone to read."
                    />
                  </label>
                  <p className="gift-privacy-copy">
                    The site operator can link your account to this gift.
                    Amazon’s original email may include the sender name or
                    message you enter there. This setting only controls your
                    public wishlist name.
                  </p>
                </>
              )}
              {!session ? (
                <button className="btn btn-red full" disabled>
                  Checking sign-in…
                </button>
              ) : !session.user ? (
                <Link className="btn btn-red full" href={authHref}>
                  Sign in to send a gift <ArrowRight size={17} />
                </Link>
              ) : !session.user.verified ? (
                <>
                  <p className="error">
                    Verify your inbox before sending a gift.
                  </p>
                  <Link className="btn btn-red full" href={authHref}>
                    Verify my inbox
                  </Link>
                </>
              ) : (
                <button
                  className="btn btn-red full"
                  disabled={busy || invalid}
                  onClick={prepare}
                >
                  {busy
                    ? "Preparing your gift…"
                    : `${session.giftingLive ? "Prepare" : "Preview"} ${money(amount)}`}{" "}
                  <ArrowRight size={17} />
                </button>
              )}
            </>
          )}
          {step === 2 && !session?.giftingLive && (
            <div className="gifting-preview" role="status">
              <Mail size={24} />
              <p>
                You’ve chosen {money(amount)}. No gift has been sent and no
                relay address has been created. Real gifting opens after email
                delivery is configured and tested.
              </p>
              <button className="btn btn-red" onClick={onClose}>
                Done
              </button>
            </div>
          )}
          {relay && (
            <>
              <p className="gift-tracking" role="status" aria-live="polite">
                {giftStatusLabel[status] || "Checking delivery"}.{" "}
                <Link href="/gifts">Your outgoing gifts →</Link>
              </p>
              {step === 2 && status === "AWAITING_EMAIL" && (
                <>
                  <p className="drawer-copy">
                    This address belongs to this gift attempt. Paste it into
                    Amazon’s recipient email field. You selected{" "}
                    <b>{money(amount)}</b>; the verified Amazon card value
                    updates the wish’s progress. Keep this address to yourself.
                  </p>
                  <label className="field">
                    THIS GIFT’S PRIVATE RELAY ADDRESS
                    <div className="relay-box">
                      <code>{relay}</code>
                      <button
                        className="icon-btn"
                        aria-label="Copy relay email"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(relay);
                            setCopied(true);
                          } catch {
                            setError("Select and copy the address manually.");
                          }
                        }}
                      >
                        {copied ? <Check size={18} /> : <Copy size={18} />}
                      </button>
                    </div>
                  </label>
                  <div className="privacy-note">
                    <ShieldCheck size={20} />
                    <p>
                      The recipient’s private email stays hidden. This address
                      maps your signed-in account to their wish.
                    </p>
                  </div>
                  <a
                    href="https://www.amazon.in/gift-card-store/b?node=3704982031"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-red full"
                    onClick={() => setStep(3)}
                  >
                    Open Amazon.in e-Gift Cards <ArrowUpRight size={17} />
                  </a>
                  <button
                    className="text-btn centered"
                    onClick={() => setStep(3)}
                  >
                    Read delivery instructions <ArrowRight size={14} />
                  </button>
                </>
              )}
              {step === 3 && (
                <>
                  <div className="guide">
                    <div>
                      <span>01</span>
                      <p>
                        Choose <b>{money(amount)}</b> and <b>Email</b> delivery
                        on Amazon.in.
                      </p>
                    </div>
                    <div>
                      <span>02</span>
                      <p>
                        Use <code>{relay}</code> as the recipient. Don’t reuse
                        this address for another gift.
                      </p>
                    </div>
                    <div>
                      <span>03</span>
                      <p>
                        Check the sender name and message on Amazon. The
                        recipient will receive the original email.
                      </p>
                    </div>
                    <div>
                      <span>04</span>
                      <p>
                        Complete the purchase on Amazon. Progress changes only
                        after the gift email passes verification and forwarding
                        is accepted. Opening Amazon isn’t confirmation.
                      </p>
                    </div>
                  </div>
                  <button className="btn btn-red full" onClick={onClose}>
                    Got it <Check size={17} />
                  </button>
                  <button
                    className="text-btn centered"
                    onClick={() => setStep(2)}
                  >
                    Back to the relay address
                  </button>
                </>
              )}
            </>
          )}
          <div className="drawer-bottom">
            <Mail size={14} /> No payments on SleighMail. Purchase only on
            Amazon.in.
          </div>
        </>
      )}
    </Modal>
  );
}
