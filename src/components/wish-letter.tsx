"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  LockKeyhole,
  Mail,
  Share2,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { money } from "@/lib/config";
import type { Gift, PublicWishlist } from "@/lib/types";

// Product search terms are supplied in the owner's Amazon reference link.
// Keep the owner's title as the fallback; never invent a product or a story.
export function wishItemName(item: Gift) {
  try {
    const search = new URL(item.amazonUrl).searchParams.get("k")?.trim();
    if (search) return search.charAt(0).toUpperCase() + search.slice(1);
  } catch {}
  return item.title;
}

export function IndiaStamp() {
  return (
    <div className="india-postage" aria-label="With love, India">
      <svg
        aria-hidden="true"
        width="30"
        height="29"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M21 29C14 21 14 12 9 7C7 12 3 13 4 17C8 17 7 22 11 23C15 21 16 27 21 29ZM22 28C22 18 28 9 34 7C34 11 39 13 37 17C32 17 34 22 29 22C27 20 26 26 22 28Z"
          fill="currentColor"
          opacity=".85"
        />
        <path d="M11 14L23 30M32 13L22 29" stroke="#FFF5E3" strokeWidth="1.1" />
        <circle cx="19" cy="29" r="3.5" fill="#B52D35" />
        <circle cx="25" cy="29" r="3.5" fill="#B52D35" />
        <circle cx="22" cy="34" r="3.5" fill="#B52D35" />
      </svg>
      <span>WITH LOVE</span>
      <b>INDIA</b>
    </div>
  );
}

export function WishLetter({
  item,
  wishlist,
  featured = false,
  onGift,
  onShare,
  canShare = false,
}: {
  item: Gift;
  wishlist: PublicWishlist;
  featured?: boolean;
  canShare?: boolean;
  onGift: (item: Gift) => void;
  onShare: (item: Gift) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const reducedMotion = useReducedMotion();
  const Title = featured ? "h2" : "h3";
  const granted = item.state === "FUNDED_LOCKED";
  const paused = !granted && item.manualLocked;
  const progress = Math.min(
    100,
    Math.round((item.fundedInr / item.targetInr) * 100),
  );
  const bonus = Math.max(0, item.fundedInr - item.targetInr);
  const owner = wishlist.name || `@${wishlist.username}`;
  const product = wishItemName(item);
  return (
    <article
      className={`wish-letter ${featured ? "featured-letter" : "collection-letter"}`}
      aria-label={`${owner}’s wish: ${product}`}
    >
      <div className="letter-paper">
        <div className="letter-address">
          <div className="letter-sender">
            <span className="letter-avatar" aria-hidden="true">
              {wishlist.avatar}
            </span>
            <div>
              <span className="letter-kicker">A WISH FROM</span>
              <Link href={`/${wishlist.username}`}>{owner}</Link>
              <span className="letter-handle">@{wishlist.username}</span>
            </div>
          </div>
          <IndiaStamp />
        </div>
        <div className="letter-story">
          <div className="letter-opening">
            <p className="dear-santa">Dear Santa,</p>
            <Title className="letter-title">{product}</Title>
          </div>
          <div className="letter-photo">
            <img
              src={
                imageFailed
                  ? "/images/gift-placeholder.svg"
                  : item.imageUrl.startsWith("/")
                    ? item.imageUrl
                    : `/api/images/${item.id}?v=${encodeURIComponent(item.updatedAt)}`
              }
              onError={() => setImageFailed(true)}
              alt={product}
              loading={featured ? "eager" : "lazy"}
            />
          </div>
          <p className="letter-reason">{item.note}</p>
          {featured && (
            <p className="letter-signoff">
              <span>From,</span> {owner.split(" ")[0]}
            </p>
          )}
        </div>
        <div className="letter-funding">
          <div className="letter-amount">
            <span>
              <strong>{money(item.fundedInr)}</strong> raised
            </span>
            <span>
              Goal <strong>{money(item.targetInr)}</strong>
            </span>
          </div>
          <div
            className="letter-progress"
            role="progressbar"
            aria-label={`${product} funding`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-valuetext={`${money(item.fundedInr)} raised of ${money(item.targetInr)}`}
          >
            <motion.span
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: reducedMotion ? 0 : 0.7 }}
            />
          </div>
          {bonus > 0 && (
            <p className="letter-bonus">
              +{money(bonus)} received after the goal
            </p>
          )}
        </div>
        {granted ? (
          <div className="letter-granted">
            <span>Wish granted</span>
            <p>Fully funded. Thank you, Santas.</p>
          </div>
        ) : paused ? (
          <div className="letter-paused">
            <LockKeyhole size={17} /> Gifting is paused by the owner.
          </div>
        ) : (
          <div className="letter-gifting">
            <button className="btn btn-red" onClick={() => onGift(item)}>
              Send a gift card <ArrowUpRight size={17} />
            </button>
            <p>
              Buy on Amazon.in. We forward the gift email to{" "}
              {owner.split(" ")[0]}’s private inbox. Their real email stays
              hidden.
            </p>
          </div>
        )}
        <div className="letter-actions">
          <details className="letter-notes">
            <summary>
              <Mail size={16} />
              <span>
                Notes from Santas <span>({item.contributions.length})</span>
              </span>
              <ChevronDown size={16} />
            </summary>
            <div className="letter-note-list">
              {item.contributions.length ? (
                item.contributions.map((note) => (
                  <div className="letter-note" key={note.id}>
                    <p>
                      {note.message ? `“${note.message}”` : "No note included."}
                    </p>
                    <div>
                      <span>{note.senderAlias}</span>
                      <strong>{money(note.amountInr)}</strong>
                    </div>
                  </div>
                ))
              ) : (
                <p className="letter-no-notes">
                  No notes yet. You can include one with your gift card.
                </p>
              )}
            </div>
          </details>
          {canShare && (
            <button
              className="letter-share"
              onClick={() => onShare(item)}
              aria-label={`Share ${product}`}
            >
              <Share2 size={16} />
              <span>Share wish</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
