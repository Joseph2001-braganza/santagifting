"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Mail,
  ShieldCheck,
} from "lucide-react";
import type { Gift, PublicWishlist } from "@/lib/types";
import { WishLetter } from "./wish-letter";

type Filter = "all" | "open" | "granted";

export function SantaHomepage({
  wishlist,
  onGift,
  onShare,
}: {
  wishlist: PublicWishlist;
  onGift: (item: Gift) => void;
  onShare: (item: Gift) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const featured =
    wishlist.items.find(
      (item) =>
        item.id === "coffee" ||
        /filter[+ ]coffee|filter[+ ]coffee[+ ]kit/i.test(item.amazonUrl),
    ) || wishlist.items[0];
  // Preserve every wish; show another letter first when browsing below the feature.
  const collection = [
    ...wishlist.items.filter((item) => item.id !== featured?.id),
    ...(featured ? [featured] : []),
  ];
  const isOpen = (item: Gift) => item.state === "ACTIVE" && !item.manualLocked;
  const isGranted = (item: Gift) => item.state === "FUNDED_LOCKED";
  const visible = collection.filter(
    (item) =>
      filter === "all" || (filter === "open" ? isOpen(item) : isGranted(item)),
  );
  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All wishes", count: collection.length },
    {
      id: "open",
      label: "Open wishes",
      count: collection.filter(isOpen).length,
    },
    {
      id: "granted",
      label: "Granted",
      count: collection.filter(isGranted).length,
    },
  ];
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="santa-invitation" aria-labelledby="santa-headline">
        <div className="invitation-copy">
          <p className="post-office-eyebrow">
            <Mail size={16} /> THE CHRISTMAS POST OFFICE <span>DEC · 2026</span>
          </p>
          <h1 id="santa-headline">
            Whose Santa
            <br />
            will you be?
          </h1>
          <p className="invitation-description">
            Share your wishlist or help fulfill someone else’s wish with an
            Amazon.in e-gift card.
          </p>
          <div className="invitation-actions">
            <Link href="#wishlists" className="btn btn-red">
              Browse wishes <ArrowDown size={17} />
            </Link>
            <Link href="/auth" className="write-wishlist">
              Write my wishlist <ArrowUpRight size={17} />
            </Link>
          </div>
          <p className="invitation-privacy">
            <ShieldCheck size={17} />
            <span>
              No payments on SleighMail.
              <br />
              No home addresses shared.
            </span>
          </p>
          <div className="santa-signature" aria-label="Yours, Santa">
            Yours, <span>Santa</span>
            <svg width="56" height="12" viewBox="0 0 56 12" aria-hidden="true">
              <path
                d="M2 8C13 2 29 2 53 5M10 10C25 5 40 4 51 7"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
        {featured && (
          <div className="featured-envelope">
            <img
              className="santa-mitten"
              src="/images/santa-mitten.svg"
              alt=""
              aria-hidden="true"
            />
            <WishLetter
              item={featured}
              wishlist={wishlist}
              featured
              onGift={onGift}
              onShare={onShare}
            />
            <p className="envelope-caption">
              TO SANTA <span>·</span> FROM {wishlist.name.toUpperCase()}{" "}
              <span>·</span> VIA SLEIGHMAIL
            </p>
          </div>
        )}
      </section>
      <section
        className="christmas-collection"
        id="wishlists"
        aria-labelledby="collection-title"
      >
        <div className="post-office-container">
          <div className="christmas-collection-heading">
            <div>
              <p className="post-office-eyebrow">THE WISH POST</p>
              <h2 id="collection-title">Letters waiting for Santa.</h2>
            </div>
            <p>
              Read a wish. Meet the person behind it.
              <br /> Send a gift card, in any amount you choose.
            </p>
          </div>
          <div className="christmas-collection-toolbar">
            <div
              className="wish-filters"
              role="group"
              aria-label="Filter wishes"
            >
              {filters.map((tab) => (
                <button
                  key={tab.id}
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label} <span>{tab.count}</span>
                </button>
              ))}
            </div>
            <p className="collection-live">
              <span /> Funding updates automatically
            </p>
          </div>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {visible.length}{" "}
            {filter === "all" ? "" : filter === "open" ? "open " : "granted "}
            wishes shown.
          </p>
          <div className="christmas-letter-grid">
            {visible.map((item) => (
              <WishLetter
                key={item.id}
                item={item}
                wishlist={wishlist}
                onGift={onGift}
                onShare={onShare}
              />
            ))}
            {visible.length === 0 && (
              <div className="letter-empty">
                <Mail size={28} />
                <h3>No letters in this tray yet.</h3>
                <p>
                  {filter === "granted"
                    ? "Wishes will appear here when they reach their goal."
                    : "Try another filter to read the other wishes."}
                </p>
                <button
                  className="btn btn-red"
                  onClick={() => setFilter("all")}
                >
                  See all wishes <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
          <div className="post-office-receipt">
            <ShieldCheck size={18} />
            <p>
              You send an Amazon.in e-gift card. The owner receives its email
              privately.
              <br />
              <span>
                SleighMail never takes your payment or shares a home address.
              </span>
            </p>
          </div>
        </div>
      </section>
      <section
        className="christmas-how"
        id="how-it-works"
        aria-labelledby="delivery-title"
      >
        <div className="post-office-container">
          <div className="christmas-how-heading">
            <p className="post-office-eyebrow">SPECIAL DELIVERY, EXPLAINED</p>
            <h2 id="delivery-title">
              From your heart
              <br />
              to their inbox.
            </h2>
            <Link href="/auth" className="write-wishlist">
              Or write your own wishlist <ArrowUpRight size={17} />
            </Link>
          </div>
          <ol className="postal-steps">
            <li>
              <span>01</span>
              <div>
                <h3>Choose someone’s wish.</h3>
                <p>
                  Read their reason and choose how much you’d like to give. You
                  don’t have to fund the whole wish.
                </p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Send a card on Amazon.in.</h3>
                <p>
                  Copy the wish’s private relay address into Amazon’s recipient
                  email field. Add your name, an alias, or “Secret Santa”.
                </p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>We deliver the gift email.</h3>
                <p>
                  We forward Amazon’s verified gift email to the owner’s private
                  inbox and update the wish’s progress.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>
      <section className="christmas-write">
        <div className="post-office-container">
          <div>
            <p className="post-office-eyebrow">
              THERE’S ROOM FOR YOUR LETTER, TOO
            </p>
            <h2>
              What’s on your
              <br />
              <em>Christmas wishlist?</em>
            </h2>
          </div>
          <div>
            <p>
              Give your wishes a home, share the link,
              <br />
              and let your Secret Santa find you.
            </p>
            <Link href="/auth" className="btn btn-red">
              Write my wishlist <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
