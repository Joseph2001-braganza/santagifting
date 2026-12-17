import Link from "next/link";
import { Header } from "@/components/header";
export default function NotFound() {
  return (
    <>
      <Header />
      <main className="not-found">
        <span className="eyebrow">404 · A LITTLE LOST IN THE POST</span>
        <h1>
          This wish hasn’t
          <br />
          found its way here.
        </h1>
        <p>
          The link may have changed. There’s still a little magic waiting at
          home.
        </p>
        <Link className="btn btn-red" href="/">
          Back to the little wish club ↗
        </Link>
      </main>
    </>
  );
}
