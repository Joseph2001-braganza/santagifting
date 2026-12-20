"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Mail,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import type { BrowseWishes, Gift, PublicWishlist } from "@/lib/types";
import { WishLetter } from "./wish-letter";

type Filter = "all" | "open" | "granted";

export function SantaHomepage({
  initialBrowse,
  shareUsername,
  onGift,
  onShare,
}: {
  initialBrowse?: BrowseWishes;
  shareUsername?: string | null;
  onGift: (item: Gift) => void;
  onShare: (item: Gift, owner?: PublicWishlist) => void;
}) {
  const [filter, setFilter] = useState<Filter>("open");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BrowseWishes | null>(initialBrowse || null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(
          `/api/wishes?filter=${filter}&page=${page}`,
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (active) {
          setData(result);
          setError("");
        }
      } catch {
        if (active) setError("Could not refresh wishes. Please try again.");
      }
    };
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [filter, page]);
  const visible = data?.letters || [];
  const featuredLetter = visible[0];
  const featured = featuredLetter?.item;
  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All wishes", count: data?.counts.all || 0 },
    { id: "open", label: "Open wishes", count: data?.counts.open || 0 },
    { id: "granted", label: "Granted", count: data?.counts.granted || 0 },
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
              wishlist={featuredLetter.wishlist}
              featured
              canShare={shareUsername === featuredLetter.wishlist.username}
              onGift={onGift}
              onShare={(item) => onShare(item, featuredLetter.wishlist)}
            />
            <p className="envelope-caption">
              TO SANTA <span>·</span> FROM{" "}
              {featuredLetter.wishlist.name.toUpperCase()} <span>·</span> VIA
              SLEIGHMAIL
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
              <p className="post-office-eyebrow">IN THE POSTBAG</p>
              <h2 id="collection-title">Letters waiting for Santa.</h2>
            </div>
            <p>
              A better morning. A new hobby. Something they’ll use.
              <br /> Read their letter and choose what you’d like to give.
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
                  onClick={() => {
                    setFilter(tab.id);
                    setPage(1);
                    setData(null);
                  }}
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
          <p>Recent activity first · Six wishes per page</p>
          {error && <p role="alert">{error}</p>}
          <div className="christmas-letter-grid">
            {visible.map(({ item, wishlist: owner }) => (
              <WishLetter
                key={item.id}
                item={item}
                wishlist={owner}
                canShare={shareUsername === owner.username}
                onGift={onGift}
                onShare={(item) => onShare(item, owner)}
              />
            ))}
            {!data && !error && <p role="status">Loading wishes…</p>}
            {data && visible.length === 0 && (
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
          <nav aria-label="Wish pages" className="wish-pagination">
            <button
              className="btn btn-dark-outline"
              disabled={page <= 1}
              onClick={() => {
                setPage(page - 1);
                setData(null);
              }}
            >
              Previous
            </button>
            <span>
              Page {page} of {data?.pages || page}
            </span>
            <button
              className="btn btn-dark-outline"
              disabled={!data || page >= data.pages}
              onClick={() => {
                setPage(page + 1);
                setData(null);
              }}
            >
              Next
            </button>
          </nav>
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
            <p className="post-office-eyebrow">AT THE COUNTER</p>
            <h2 id="delivery-title">
              A gift card.
              <br />A private delivery.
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
      <section className="post-counter" aria-labelledby="counter-title">
        <div className="post-office-container counter-layout">
          <div className="counter-intro">
            <p className="post-office-eyebrow">BEFORE YOU POST</p>
            <h2 id="counter-title">
              A few things <br />
              <em>worth knowing.</em>
            </h2>
            <p>
              No wrapping paper required.
              <br />
              Just a wish and a working inbox.
            </p>
            <span className="counter-mark" aria-hidden="true">
              <Mail size={25} /> SLEIGHMAIL
              <br />
              INDIA · CHRISTMAS POST
            </span>
          </div>
          <div className="counter-questions">
            {[
              [
                "What am I actually sending?",
                "An Amazon.in e-gift card. The person receives its email in their private inbox and chooses how to redeem it. SleighMail doesn’t buy or ship the item in their letter.",
              ],
              [
                "Do I need to pay for the whole wish?",
                "No. Choose an amount up to ₹5,000 in the gifting flow. A wish can receive gift cards from more than one Santa.",
              ],
              [
                "Who can see my email address?",
                "Your private email isn’t shown on your wishlist. Each wish has its own relay address for gift delivery. Don’t put private details in your wish or a gift note: those notes can appear on the public letter.",
              ],
              [
                "How many wishes can I write?",
                "One new wish per calendar month, with a goal up to ₹5,000. The month resets at midnight on the first in India. Choose something you’ll look forward to using.",
              ],
              [
                "Why does gifting say ‘preview’?",
                "The post office is still connecting its email delivery. You can try the amount picker, but don’t purchase a gift card until live delivery is available. A preview doesn’t send money or change a wish’s progress.",
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section className="christmas-write">
        <div className="post-office-container">
          <div>
            <p className="post-office-eyebrow">YOUR TURN TO WRITE</p>
            <h2>
              What’s on your
              <br />
              <em>Christmas wishlist?</em>
            </h2>
          </div>
          <div>
            <p>
              One wish a month. Up to ₹5,000.
              <br />
              Tell someone why it matters to you.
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
