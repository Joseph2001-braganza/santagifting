"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  FlaskConical,
  LockKeyhole,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Header, Footer } from "./header";
export function AuthForm({
  dev,
  initialLogin,
}: {
  dev: boolean;
  initialLogin: boolean;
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
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="auth-main">
        <div className="auth-story">
          <span className="eyebrow section-eyebrow">
            A LITTLE CORNER OF THE INTERNET, WITH HEART
          </span>
          <h1>
            Your wishes.
            <br />A little <em>possibility.</em>
          </h1>
          <p>
            Give the little things you’re dreaming of a home.
            <br />
            You never know who might make them come true.
          </p>
          <div className="auth-envelope">
            <Mail size={75} strokeWidth={0.8} />
            <span>
              TO: SOMEONE LOVELY
              <br />
              FROM: A LITTLE MAGIC
            </span>
            <div className="auth-seal">✦</div>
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
          <span className="eyebrow">THE LITTLE WISHLIST CLUB</span>
          <h2>
            {login ? "Welcome back, dreamer." : "Let’s make a little magic."}
          </h2>
          <p>
            {login
              ? "Your little corner of joy is waiting."
              : "A few details, and a world of possibility."}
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
                "Back to my wishes"
              ) : (
                "Give my wishes a home"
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
            {login ? "New to a little magic?" : "Already part of the club?"}{" "}
            <button
              onClick={() => {
                setLogin(!login);
                setError("");
              }}
            >
              {login ? "Make a wish" : "Come on in"}
            </button>
          </p>
          {dev && (
            <>
              <div className="auth-divider">
                <span>OR TAKE A LITTLE LOOK</span>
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
      <Footer />
    </>
  );
}
