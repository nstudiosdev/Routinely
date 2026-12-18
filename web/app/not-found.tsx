import Link from "next/link";

export default function NotFound(): React.ReactElement {
  return (
    <div className="view fallback-view">
      <div className="fallback-card">
        <div className="fallback-code" aria-hidden="true">
          404
        </div>
        <h2>This page isn’t on the board.</h2>
        <p>
          The link may be old, or the page moved. Head back to your week or
          today’s list.
        </p>
        <div className="fallback-actions">
          <Link className="btn primary" href="/routine">
            Back to the board
          </Link>
          <Link className="btn" href="/daily">
            Open Daily
          </Link>
        </div>
      </div>
    </div>
  );
}
