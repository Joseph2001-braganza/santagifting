"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  FlaskConical,
  LockKeyhole,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Header, Footer } from "./header";
import { IndiaStamp } from "./wish-letter";
export function AuthForm({
  dev,
  initialLogin,
  nextPath = "/dashboard",
}: {
  dev: boolean;
  initialLogin: boolean;
  nextPath?: string;
}) {
  const [login, setLogin] = useState(initialLogin),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const router = useRouter();
  async function send(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      if (b.requiresVerification) {
        setNotice(
          "Check your private inbox for a confirmation link. Your wishes are almost home.",
        );
        setLogin(true);
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="santa-home santa-auth">
      <Header festive />
      <main className="auth-main" id="main-content">
        <div className="auth-story">
          <span className="eyebrow section-eyebrow">
            THE CHRISTMAS POST OFFICE
          </span>
          <h1>
            Every wish starts <br />
            with <em>a letter.</em>
          </h1>
          <p>
            Write your wishlist. Share it with your Secret Santas.
            <br />
            Receive Amazon.in e-gift cards in your private inbox.
          </p>
          <div className="auth-envelope">
            <div className="auth-envelope-address">
              <span>
                TO SANTA
                <br />
                VIA SLEIGHMAIL
              </span>
              <IndiaStamp />
            </div>
            <p>Dear Santa,</p>
            <span>Here’s what I’m wishing for this Christmas.</span>
            <img src="/images/santa-mitten.svg" alt="" aria-hidden="true" />
          </div>
          <div className="auth-trust">
            <ShieldCheck size={18} />
            <p>
              Your email is encrypted. Your address is never needed.
              <br />
              Your wishes are the only thing you share.
            </p>
          </div>
        </div>
        <div className="auth-card">
          <span className="eyebrow">YOUR LETTER STARTS HERE</span>
          <h2>
            {login ? "Welcome back, Santa." : "Write your Christmas wishlist."}
          </h2>
          <p>
            {login
              ? "Sign in to your wishlist and your private post office."
              : "Create your account. Your email stays private."}
          </p>
          {notice && (
            <p className="success-note" role="status">
              {notice}
            </p>
          )}
          <form
            id="auth-form"
            onSubmit={(e) => {
              e.preventDefault();
              void send({
                ...Object.fromEntries(new FormData(e.currentTarget)),
                action: login ? "login" : "signup",
              });
            }}
          >
            {!login && (
              <>
                <label className="field">
                  Your name
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    placeholder="Aarav Mehta"
                    minLength={2}
                    maxLength={50}
                  />
                </label>
                <label className="field">
                  Your wishlist handle
                  <div className="handle-input">
                    <span>@</span>
                    <input
                      name="username"
                      required
                      placeholder="yourname"
                      pattern="[a-z][a-z0-9_]{2,19}"
                      title="3–20 lowercase letters, numbers or underscores, starting with a letter"
                      maxLength={20}
                    />
                  </div>
                </label>
              </>
            )}
            <label className="field">
              Private email
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
              />
            </label>
            <label className="field">
              Password
              <input
                type="password"
                name="password"
                autoComplete={login ? "current-password" : "new-password"}
                required
                minLength={10}
                maxLength={128}
                placeholder="At least 10 characters"
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button disabled={busy} className="btn btn-red full">
              {busy ? (
                <Loader2 size={17} className="spin" />
              ) : login ? (
                "Sign in to my wishlist"
              ) : (
                "Create my wishlist"
              )}
              <ArrowUpRight size={16} />
            </button>
          </form>
          {login && (
            <button
              type="button"
              className="text-btn centered"
              onClick={() => {
                const form = document.getElementById(
                  "auth-form",
                ) as HTMLFormElement;
                void send({
                  action: "resend",
                  email: new FormData(form).get("email"),
                });
              }}
            >
              Resend my verification email
            </button>
          )}
          <p className="auth-switch">
            {login ? "New to SleighMail?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setLogin(!login);
                setError("");
              }}
            >
              {login ? "Write a wishlist" : "Sign in"}
            </button>
          </p>
          {dev && (
            <>
              <div className="auth-divider">
                <span>TRY THE POST OFFICE</span>
              </div>
              <button
                className="btn btn-outline full"
                disabled={busy}
                onClick={() => send({ action: "demo" })}
              >
                <FlaskConical size={16} />
                Explore the demo dashboard <ArrowUpRight size={14} />
              </button>
            </>
          )}
          <div className="auth-private">
            <LockKeyhole size={12} /> YOUR INBOX STAYS YOURS. ALWAYS.
          </div>
        </div>
      </main>
      <Footer festive />
    </div>
  );
}
