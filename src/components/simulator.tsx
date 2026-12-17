"use client";
import { useCallback, useState } from "react";
import {
  FlaskConical,
  ArrowRight,
  Check,
  ShieldAlert,
  Mail,
  Loader2,
  Terminal,
} from "lucide-react";
import { Modal } from "./modal";
import type { PublicWishlist } from "@/lib/types";
import { money } from "@/lib/config";
export function Simulator({
  wishlist,
  onUpdate,
}: {
  wishlist: PublicWishlist;
  onUpdate: () => void;
}) {
  const [open, setOpen] = useState(false),
    [id, setId] = useState(wishlist.items[0]?.id || ""),
    [amount, setAmount] = useState(500),
    [alias, setAlias] = useState("Secret Santa"),
    [note, setNote] = useState("A little magic, just for you. Happy holidays!"),
    [busy, setBusy] = useState(false),
    [logs, setLogs] = useState<{ error: boolean; text: string }[]>([]);
  const close = useCallback(() => setOpen(false), []);
  async function simulate(spam = false) {
    setBusy(true);
    try {
      const r = await fetch("/api/dev/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: id,
          amount: spam ? 5000 : amount,
          alias,
          note,
          spam,
        }),
      });
      const body = await r.json();
      setLogs((l) =>
        [
          {
            error: !r.ok,
            text: r.ok
              ? `${money(amount)} verified → forwarded to private inbox (sandbox sink). ${body.locked ? "FUNDED & LOCKED." : "Progress updated."}`
              : `${r.status} ${body.error} · No email forwarded. No progress changed.`,
          },
          ...l,
        ].slice(0, 8),
      );
      onUpdate();
    } catch {
      setLogs((l) => [
        { error: true, text: "Could not reach the webhook. Try again." },
        ...l,
      ]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="simulator-toggle" onClick={() => setOpen(true)}>
        <FlaskConical size={15} />
        <span>Santa’s sandbox</span>
        <span className="dev-label">DEV</span>
      </button>
      <Modal
        open={open}
        onClose={close}
        title="A little behind-the-scenes magic."
        drawer
      >
        <p className="modal-subtitle">
          Test the complete signed webhook flow. No purchases, no real emails,
          just festive science.
        </p>
        <div className="sandbox-badge">
          <Terminal size={15} /> DEVELOPMENT ONLY · MOCK EMAIL RELAY
        </div>
        <label className="field">
          Choose a wish
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {wishlist.items.map((item) => (
              <option value={item.id} key={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Amount (₹)
          <input
            type="number"
            value={amount}
            min="1"
            max="1000000"
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <label className="field">
          Santa’s alias
          <input
            value={alias}
            maxLength={100}
            onChange={(e) => setAlias(e.target.value)}
          />
        </label>
        <label className="field">
          A little note
          <textarea
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button
          className="btn btn-green full"
          disabled={
            busy ||
            !id ||
            amount < 1 ||
            amount > 1000000 ||
            !Number.isInteger(amount)
          }
          onClick={() => simulate()}
        >
          {busy ? <Loader2 size={17} className="spin" /> : <Mail size={17} />}
          Simulate verified Amazon gift <ArrowRight size={15} />
        </button>
        <button
          className="btn btn-outline full spam-button"
          disabled={busy || !id}
          onClick={() => simulate(true)}
        >
          <ShieldAlert size={17} />
          Simulate spoofed email attack
        </button>
        <div className="webhook-log">
          <span className="eyebrow">LIVE WEBHOOK LOG</span>
          {logs.length ? (
            logs.map((l, i) => (
              <p className={l.error ? "log-error" : "log-success"} key={i}>
                {l.error ? <ShieldAlert size={14} /> : <Check size={14} />}
                <span>{l.text}</span>
              </p>
            ))
          ) : (
            <p>Waiting for a little magic…</p>
          )}
        </div>
      </Modal>
    </>
  );
}
