"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Check } from "lucide-react";
import { giftStatusLabel } from "@/lib/gift-status";
import { money } from "@/lib/config";
type Tracking = {
  id: string;
  status: string;
  amountInr: number;
  email?: string;
};
export function GiftTracking({ initial }: { initial: Tracking }) {
  const [gift, setGift] = useState(initial),
    [copied, setCopied] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const poll = async () => {
      try {
        const r = await fetch(`/api/gifts/${initial.id}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!r.ok) {
          if (r.status === 401)
            setError("Please sign in again to check this gift.");
          return;
        }
        const data = await r.json();
        if (!controller.signal.aborted) setGift(data);
      } catch {}
    };
    const timer = setInterval(poll, 10000);
    void poll();
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [initial.id]);
  return (
    <div className="tracking-paper">
      <p className="ledger-status" role="status" aria-live="polite">
        {giftStatusLabel[gift.status]}
      </p>
      {error && <p className="error">{error}</p>}
      {gift.email && gift.status === "AWAITING_EMAIL" ? (
        <>
          <p>
            This address is for this one gift of <b>{money(gift.amountInr)}</b>.
            Use it as the recipient email on Amazon.in. Don’t share it or use it
            for another purchase.
          </p>
          <div className="relay-box">
            <code>{gift.email}</code>
            <button
              className="icon-btn"
              aria-label="Copy gift relay email"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(gift.email!);
                  setCopied(true);
                } catch {
                  setError("Select and copy the address manually.");
                }
              }}
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <a
            className="btn btn-red"
            href="https://www.amazon.in/gift-card-store/b?node=3704982031"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Amazon.in e-Gift Cards ↗
          </a>
        </>
      ) : (
        <p>
          {gift.status === "AWAITING_EMAIL"
            ? "Live email delivery is not enabled. Don’t purchase a gift card yet."
            : gift.status === "NEEDS_REVIEW" ||
                gift.status === "DELIVERY_FAILED"
              ? "This gift needs attention. Don’t make another purchase or resend the card while it is being checked."
              : "We’re tracking the verified email’s forwarding status. No further purchase is needed."}
        </p>
      )}
      <p className="gift-privacy-copy">
        Your signed-in account is linked to this gift for support. Progress is
        counted only after verification and accepted forwarding. Amazon handles
        payment and redemption.
      </p>
      <Link href="/gifts">← All gifts I’m sending</Link>
    </div>
  );
}
