"use client";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Heart,
  LockKeyhole,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { money } from "@/lib/config";
import type { Gift } from "@/lib/types";
export function Postcard({
  item,
  onGift,
  onShare,
  featured = false,
  index = 0,
}: {
  item: Gift;
  onGift: (item: Gift) => void;
  onShare: (item: Gift) => void;
  featured?: boolean;
  index?: number;
}) {
  const [flipped, setFlipped] = useState(false),
    [celebrate, setCelebrate] = useState(false);
  const prior = useRef(item.state);
  useEffect(() => {
    if (prior.current !== "FUNDED_LOCKED" && item.state === "FUNDED_LOCKED") {
      setCelebrate(true);
      const t = setTimeout(() => setCelebrate(false), 3000);
      return () => clearTimeout(t);
    }
    prior.current = item.state;
  }, [item.state]);
  const percent = Math.min(
    100,
    Math.round((item.fundedInr / item.targetInr) * 100),
  );
  const locked = item.state === "FUNDED_LOCKED" || item.manualLocked;
  const bonus = Math.max(0, item.fundedInr - item.targetInr);
  return (
    <div className={`postcard-wrap ${featured ? "featured-card" : ""}`}>
      <motion.article
        className={`postcard ${celebrate ? "celebrate" : ""}`}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 65, damping: 17 }}
      >
        <div className="postcard-front">
          <div className="postcard-top">
            <span className="eyebrow">
              WISH NO. {String(index + 1).padStart(3, "0")}
            </span>
            <span
              className={`postcard-status ${locked ? "status-locked" : ""}`}
            >
              <span />{" "}
              {item.state === "FUNDED_LOCKED"
                ? "WISH GRANTED"
                : item.manualLocked
                  ? "GIFTING PAUSED"
                  : "A LITTLE WISH"}
            </span>
          </div>
          <div className={`product-image product-${item.id}`}>
            <img
              src={item.imageUrl}
              alt={
                item.id === "keyboard"
                  ? "Sage green mechanical keyboard"
                  : item.id === "coffee"
                    ? "Brass South Indian filter coffee set"
                    : item.id === "headphones"
                      ? "Sony wireless headphones"
                      : item.id === "shoes"
                        ? "Sage green running shoes"
                        : item.title
              }
            />
            <div className="postage-stamp">
              <Sparkles size={20} />
              <span>WITH LOVE</span>
              <b>INDIA</b>
            </div>
            <div className="postmark">
              DEC 2026 <span>• VERIFIED</span>
            </div>
            {item.state === "FUNDED_LOCKED" && (
              <div className="wax-seal">
                <Check size={21} />
                <span>
                  WISH
                  <br />
                  GRANTED
                </span>
              </div>
            )}
          </div>
          <div className="postcard-content">
            <div className="category-row">
              <span className="eyebrow">{item.category}</span>
              <button
                className="icon-btn share-small"
                aria-label={`Share ${item.title}`}
                onClick={() => onShare(item)}
              >
                <ArrowUpRight size={18} />
              </button>
            </div>
            <h3>{item.title}</h3>
            <p className="item-note">{item.note}</p>
            <div className="funding">
              <div>
                <strong>{money(item.fundedInr)}</strong>
                <span> of {money(item.targetInr)}</span>
                <b>{percent}%</b>
              </div>
              <div className="progress-track">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
                  className={locked ? "progress-complete" : ""}
                />
              </div>
            </div>
            <div className="contributors">
              <div className="mini-avatars">
                {item.contributions.slice(0, 3).map((c, i) => (
                  <span
                    key={c.id}
                    style={{ background: ["#c8d1be", "#e3bcb0", "#d3c5a6"][i] }}
                  >
                    {c.senderAlias === "Secret Santa"
                      ? "S"
                      : c.senderAlias.replace("@", "")[0].toUpperCase()}
                  </span>
                ))}
              </div>
              <span>
                {item.contributions.length
                  ? `${item.contributions.length} kind ${item.contributions.length === 1 ? "soul" : "souls"} & counting`
                  : "Be the first little spark"}
              </span>
              {bonus > 0 && (
                <small className="bonus">+{money(bonus)} bonus!</small>
              )}
            </div>
            {locked ? (
              <div className="funded-button">
                <LockKeyhole size={14} />
                {item.manualLocked && item.state !== "FUNDED_LOCKED"
                  ? "GIFTING PAUSED"
                  : "FUNDED & LOCKED"}
                <Check size={14} />
              </div>
            ) : (
              <button
                className="btn btn-red full gift-button"
                onClick={() => onGift(item)}
              >
                Send a little joy <ArrowUpRight size={16} />
              </button>
            )}
          </div>
          <div className="postcard-bottom">
            <span>
              <ShieldCheck size={12} /> AMAZON-VERIFIED GIFTS
            </span>
            <button onClick={() => setFlipped(true)}>
              Read the little notes <RotateCw size={13} />
            </button>
          </div>
        </div>
        <div className="postcard-back" aria-hidden={!flipped}>
          <div className="postcard-top">
            <span className="eyebrow">DELIVERED WITH LOVE</span>
            <Heart size={17} />
          </div>
          <span className="eyebrow back-eyebrow">
            THE SECRET SANTA NOTE WALL
          </span>
          <h3>
            Little notes.
            <br />
            <em>Big feelings.</em>
          </h3>
          <div className="note-wall">
            {item.contributions.length ? (
              item.contributions.map((c) => (
                <div className="santa-note" key={c.id}>
                  <span>
                    “{c.message || "A little festive magic, just for you."}”
                  </span>
                  <div>
                    <b>{c.senderAlias}</b>
                    <small>
                      <ShieldCheck size={12} />
                      {money(c.amountInr)}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-notes">
                <MailIllustration />
                <p>The first little note could be yours.</p>
              </div>
            )}
          </div>
          <button
            className="text-btn back-flip"
            tabIndex={flipped ? 0 : -1}
            onClick={() => setFlipped(false)}
          >
            Back to the wish <RotateCw size={14} />
          </button>
        </div>
      </motion.article>
      {celebrate && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  "--i": i,
                  background: ["#d63326", "#d4a24c", "#165b45"][i % 3],
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
function MailIllustration() {
  return <span style={{ fontSize: 40, color: "#b6986a" }}>✉</span>;
}
