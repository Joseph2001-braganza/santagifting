"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function AdminGiftControls({
  id,
  amount,
  observed,
  updatedAt,
  editable,
  mismatch,
  archived,
}: {
  id: string;
  amount: number;
  observed: number | null;
  updatedAt: string;
  editable: boolean;
  mismatch: boolean;
  archived: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(observed ?? amount),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function act(
    action: "correct_amount" | "archive" | "restore" | "notify",
  ) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(
        `/api/admin/gifts/${id}${action === "notify" ? "/notify" : ""}`,
        {
          method: action === "notify" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          ...(action === "notify"
            ? {}
            : {
                body: JSON.stringify({
                  action,
                  reason,
                  updatedAt,
                  ...(action === "correct_amount" ? { amountInr: value } : {}),
                }),
              }),
        },
      );
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      setMessage(
        action === "notify"
          ? "Notification accepted for sending."
          : b.needsReplay
            ? "Expected amount corrected. Replay the latest webhook in Resend to re-verify and forward. Progress has not changed."
            : "Ledger view updated. Gift history and funding are preserved.",
      );
      router.refresh();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="admin-gift-controls">
      <summary>Manage gift</summary>
      <div>
        <label className="field">
          Reason for change
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={5}
            maxLength={300}
            disabled={busy}
          />
        </label>
        {editable && (
          <>
            <label className="field">
              Correct expected amount (₹)
              <input
                type="number"
                min="1"
                max="5000"
                step="1"
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                disabled={busy}
              />
            </label>
            <button
              className="btn btn-red"
              disabled={
                busy ||
                reason.trim().length < 5 ||
                value < 1 ||
                value > 5000 ||
                !Number.isInteger(value)
              }
              onClick={() => act("correct_amount")}
            >
              Save expected amount
            </button>
            <p>
              Only uncounted gifts can be corrected. Verification must run again
              before funding changes.
            </p>
          </>
        )}
        {mismatch && (
          <button
            className="btn btn-ivory"
            disabled={busy || observed === null}
            onClick={() => act("notify")}
          >
            Email sender about mismatch
          </button>
        )}
        {mismatch && observed === null && (
          <p>
            Replay the latest webhook first to record the actual gift amount.
            Notify the sender before correcting the expectation if a notice is
            needed.
          </p>
        )}
        <button
          className="btn btn-ivory"
          disabled={busy || reason.trim().length < 5}
          onClick={() => act(archived ? "restore" : "archive")}
        >
          {archived ? "Restore entry" : "Archive entry"}
        </button>
        <p>
          Archiving hides the row from the active ledger. It does not erase a
          gift, undo a delivery, or change funding.
        </p>
        {message && (
          <p role="status" aria-live="polite">
            {message}
          </p>
        )}
      </div>
    </details>
  );
}
