import { AdminGiftControls } from "@/components/admin-gift-controls";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { adminLedger, giftStatuses } from "@/lib/admin-ledger";
import { giftStatusLabel } from "@/lib/gift-status";
import { money } from "@/lib/config";
import { Header, Footer } from "@/components/header";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Private gift ledger",
  robots: { index: false, follow: false },
};
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; after?: string; archived?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/auth?mode=login&next=/admin");
  if (!isAdminUser(user)) notFound();
  const query = await searchParams;
  if (
    query.status &&
    !giftStatuses.includes(query.status as (typeof giftStatuses)[number])
  )
    notFound();
  const { rows, next, stats, failures } = await adminLedger(query);
  return (
    <div className="santa-home">
      <Header festive />
      <main className="ledger-page" id="main-content">
        <p className="post-office-eyebrow">PRIVATE · POST OFFICE RECORDS</p>
        <h1>The gift ledger.</h1>
        <p className="ledger-intro">
          Who started each gift, where it’s going, and what the verified email
          confirmed. Access to this ledger is recorded.
        </p>
        <div className="ledger-stats">
          {[
            [stats.total, "Gift attempts"],
            [stats.waiting, "Awaiting email"],
            [stats.review, "Need attention"],
            [money(stats.receivedInr), "Verified gift cards"],
          ].map(([value, label]) => (
            <div key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <form className="ledger-filter" action="/admin">
          <label>
            Status{" "}
            <select name="status" defaultValue={query.status || ""}>
              <option value="">All gifts</option>
              {giftStatuses.map((status) => (
                <option key={status} value={status}>
                  {giftStatusLabel[status]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              name="archived"
              value="true"
              defaultChecked={query.archived === "true"}
            />
            Archived entries
          </label>
          <button className="btn btn-red">Filter ledger</button>
          <Link href="/dashboard">My dashboard</Link>
        </form>
        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <caption className="sr-only">
              Private sender to recipient gift records
            </caption>
            <thead>
              <tr>
                <th>Sender → recipient</th>
                <th>Wish / reference</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Recorded</th>
                <th>Admin actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((gift) => (
                <tr key={gift.id}>
                  <td>
                    <strong>{gift.sender.name}</strong>
                    <small>{gift.sender.email}</small>
                    <small>
                      @{gift.sender.username} → @
                      {gift.item.wishlist.user.username}
                    </small>
                    <span>{gift.item.wishlist.user.name}</span>
                    <small>{gift.item.wishlist.user.email}</small>
                    <small>
                      {gift.anonymous
                        ? "Public alias: Secret Santa"
                        : "Sender chose to show their name"}
                    </small>
                  </td>
                  <td>
                    <Link href={`/wish/${gift.item.id}`}>
                      {gift.item.title}
                    </Link>
                    <small className="ledger-reference">{gift.id}</small>
                  </td>
                  <td>
                    <strong>{money(gift.amountInr)} expected</strong>
                    {gift.observedAmountInr !== null && (
                      <small>
                        {money(gift.observedAmountInr)} read from authenticated
                        email
                      </small>
                    )}
                    <small>
                      {gift.contribution
                        ? `${money(gift.contribution.amountInr)} verified`
                        : "Not counted yet"}
                    </small>
                  </td>
                  <td>
                    <span
                      className={`ledger-status status-${gift.status.toLowerCase()}`}
                    >
                      {giftStatusLabel[gift.status] || gift.status}
                    </span>
                    {gift.failureCode && (
                      <small>{gift.failureCode.replaceAll("_", " ")}</small>
                    )}
                    <small>
                      {gift.deliveredAt
                        ? "Provider confirmed delivery"
                        : gift.forwardedAt
                          ? "Provider accepted forwarding"
                          : gift.verifiedAt
                            ? "Amazon email verified"
                            : "No verified card yet"}
                    </small>
                  </td>
                  <td>
                    {gift.createdAt.toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    <small>
                      {gift.createdAt.toLocaleTimeString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      IST
                    </small>
                  </td>
                  <td>
                    <AdminGiftControls
                      id={gift.id}
                      amount={gift.amountInr}
                      observed={gift.observedAmountInr}
                      updatedAt={gift.updatedAt.toISOString()}
                      editable={
                        !gift.contribution &&
                        !gift.verifiedAt &&
                        !gift.forwardedAt &&
                        ["AWAITING_EMAIL", "NEEDS_REVIEW"].includes(gift.status)
                      }
                      mismatch={gift.failureCode === "GIFT_AMOUNT_MISMATCH"}
                      archived={!!gift.archivedAt}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="ledger-empty">
              No gifts in this tray yet. New gift attempts appear here after a
              signed-in sender creates one.
            </p>
          )}
        </div>
        {next && (
          <Link
            className="btn btn-ivory"
            href={`/admin?${new URLSearchParams({ after: next, ...(query.status ? { status: query.status } : {}) })}`}
          >
            Older gifts →
          </Link>
        )}
        <section aria-labelledby="failed-email-title">
          <h2 id="failed-email-title">Email processing failures</h2>
          <p>
            Recent rejected or failed attempts. A successful webhook response
            does not mean the gift was processed. Replayed attempts may appear
            more than once; no raw email or gift code is stored here.
          </p>
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Recorded (India time)</th>
                  <th>Reason</th>
                  <th>Safe reference</th>
                </tr>
              </thead>
              <tbody>
                {failures.map((failure) => (
                  <tr key={failure.id}>
                    <td>
                      {failure.receivedAt.toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                    <td>{failure.reason.replaceAll("_", " ")}</td>
                    <td>{failure.messageHash.slice(0, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!failures.length && (
              <p className="ledger-empty">No processing failures recorded.</p>
            )}
          </div>
        </section>
        <p className="ledger-footnote">
          Private email addresses are visible only to authorized administrators.
          Redeemable gift codes are omitted. Sender identity means the account
          that created the gift attempt; Amazon handles payment. Email receipt
          does not prove redemption or purchase of the wished-for item.
        </p>
      </main>
      <Footer festive />
    </div>
  );
}
