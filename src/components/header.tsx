"use client";
import Link from "next/link";
import { ArrowUpRight, Mail, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
export function Header({
  active = "home",
  festive = false,
}: {
  active?: string;
  festive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<{
    user: { verified: boolean; admin: boolean } | null;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) setSession(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return (
    <header className="header">
      <Link href="/" className="wordmark">
        <span className="brand-icon">
          <Mail size={21} />
          {!festive && <i>✦</i>}
        </span>
        SleighMail
      </Link>
      <nav
        className={open ? "nav mobile-open" : "nav"}
        aria-label="Main navigation"
        id="main-navigation"
      >
        <Link
          className={active === "wishlist" ? "selected" : ""}
          href={festive ? "/#wishlists" : "/aarav"}
          onClick={() => setOpen(false)}
        >
          {festive ? "Browse wishes" : "The wishlists"}{" "}
          {!festive && <span className="nav-dot" />}
        </Link>
        <Link href="/#how-it-works" onClick={() => setOpen(false)}>
          How it works
        </Link>
        <Link href="/dashboard">My dashboard</Link>
        {session?.user?.verified && (
          <Link href="/gifts">Gifts I’m sending</Link>
        )}
        {session?.user?.admin && <Link href="/admin">Admin ledger</Link>}
      </nav>
      <Link href="/auth" className="btn btn-ivory nav-cta">
        {festive ? "Write my wishlist" : "Make a little wish"}{" "}
        <ArrowUpRight size={16} />
      </Link>
      <button
        className="mobile-menu icon-btn"
        aria-label="Toggle navigation"
        aria-expanded={open}
        aria-controls="main-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
export function Footer({ festive = false }: { festive?: boolean }) {
  return (
    <footer className="footer">
      <Link href="/" className="wordmark">
        <Mail size={20} /> SleighMail
      </Link>
      <p>
        {festive
          ? "Letters to Santa, from across India."
          : "A little kindness goes a long way."}
      </p>
      <span>
        {festive
          ? "WITH LOVE, FROM INDIA"
          : "MADE WITH A LITTLE MAGIC, IN INDIA"}{" "}
        <span className="india-dot">●</span>
      </span>
      <p className="footer-disclaimer">
        Independent of Amazon and X. Gifts are purchased directly on Amazon.in.
      </p>
    </footer>
  );
}
