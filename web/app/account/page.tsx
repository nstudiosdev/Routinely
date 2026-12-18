// Server wrapper (Task 12-E): `instant` cannot be exported from a Client
// Component module, so the client UI lives in `./account-screen.tsx` and
// this page owns the validation config. `RequireAuth` (root layout) renders
// no page segment during prerender for anonymous sessions, so
// instant-navigation validation cannot run here (dev-only "Dropped segment"
// insight) — opt out. No visual/behavior change.
// See `node_modules/next/dist/docs/messages/instant-unrendered-segment.md`.
import type { Metadata } from "next";
import AccountPage from "./account-screen.tsx";

export const instant = false;

export const metadata: Metadata = {
  title: "Account",
};

export default function Page(): React.ReactElement {
  return <AccountPage />;
}
