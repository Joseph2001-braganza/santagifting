"use client";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  ShieldCheck,
  Gift as GiftIcon,
} from "lucide-react";
import { Modal } from "./modal";
import { money } from "@/lib/config";
import type { Gift } from "@/lib/types";
export function GiftDrawer({
  item,
  onClose,
}: {
  item: Gift | null;
  onClose: () => void;
}) {
  const [step, setStep] = useState(1),
    [amount, setAmount] = useState(500),
    [relay, setRelay] = useState(""),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false);
  const close = useCallback(onClose, [onClose]);
  useEffect(() => {
    setStep(1);
    setRelay("");
    setError("");
    setCopied(false);
    if (!item) return;
    setAmount(Math.min(500, item.targetInr - item.fundedInr));
    fetch(`/api/items/${item.id}/relay`, { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error);
        setRelay(b.email);
      })
      .catch((e) => setError(e.message));
  }, [item?.id]);
  const remaining = item ? Math.max(0, item.targetInr - item.fundedInr) : 0;
  return (
    <Modal
      open={!!item}
      onClose={close}
      title={
        step === 1
          ? "Be someone’s little miracle."
          : step === 2
            ? "A special delivery, from you."
            : "A little kindness. All wrapped up."
      }
      drawer
    >
      <div className="steps">
        {[1, 2, 3].map((n) => (
          <span key={n} className={step >= n ? "current" : ""}>
            {step > n ? <Check size={13} /> : n}
            <i>{["Choose", "Send", "The little details"][n - 1]}</i>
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
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : (
            <>
              {step === 1 && (
                <>
                  <p className="drawer-copy">
                    Every little bit brings this wish closer. Choose an amount
                    to give directly through an Amazon.in e-gift card.
                  </p>
                  <div className="remaining">
                    <span>A little more magic needed</span>
                    <strong>{money(remaining)}</strong>
                  </div>
                  <div className="amount-grid">
                    {[250, 500, 1000].map((n) => (
                      <button
                        className={amount === n ? "amount active" : "amount"}
                        onClick={() => setAmount(n)}
                        key={n}
                      >
                        {money(n)}
                      </button>
                    ))}
                    <button
                      className={
                        amount === remaining ? "amount active" : "amount"
                      }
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
                        max="1000000"
                        value={amount || ""}
                        onChange={(e) => setAmount(Number(e.target.value))}
                      />
                    </div>
                  </label>
                  <button
                    className="btn btn-red full"
                    disabled={
                      !relay ||
                      amount < 1 ||
                      !Number.isInteger(amount) ||
                      amount > 1000000
                    }
                    onClick={() => setStep(2)}
                  >
                    Send {money(amount)} of joy <ArrowRight size={17} />
                  </button>
                </>
              )}
              {step === 2 && (
                <>
                  <p className="drawer-copy">
                    Copy this private relay address and paste it into the{" "}
                    <b>recipient email</b> field on Amazon. We’ll safely deliver
                    the gift to its owner.
                  </p>
                  <label className="field">
                    THE GIFT’S PRIVATE RELAY ADDRESS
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
                            setError(
                              "Copy unavailable. Select and copy the address manually.",
                            );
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
                      Their real email stays private. Your gift goes straight to
                      their inbox.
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
                    I’ve already opened Amazon <ArrowRight size={14} />
                  </button>
                </>
              )}
              {step === 3 && (
                <>
                  <div className="guide">
                    <div>
                      <span>01</span>
                      <p>
                        Set the amount to <b>{money(amount)}</b> and delivery to{" "}
                        <b>Email</b>.
                      </p>
                    </div>
                    <div>
                      <span>02</span>
                      <p>
                        Paste <code>{relay}</code> as the recipient.
                      </p>
                    </div>
                    <div>
                      <span>03</span>
                      <p>
                        Set “From” to <b>Secret Santa</b>, your X handle, or a
                        little mystery. Leave a kind note.
                      </p>
                    </div>
                    <div>
                      <span>04</span>
                      <p>
                        Complete your purchase on Amazon. Progress updates once
                        their verified email arrives.
                      </p>
                    </div>
                  </div>
                  <div className="success-note">
                    <GiftIcon size={22} />
                    <p>
                      Your identity is yours to share.
                      <br />
                      The joy? That’s all theirs.
                    </p>
                  </div>
                  <button className="btn btn-red full" onClick={onClose}>
                    Got it. Let’s make some magic <Check size={17} />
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
            <Mail size={14} /> No payments on SleighMail. No fees. Just
            kindness.
          </div>
        </>
      )}
    </Modal>
  );
}
