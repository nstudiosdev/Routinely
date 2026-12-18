// Server wrapper (Task 12-E): `instant` cannot be exported from a Client
// Component module, so the client UI lives in `./routine.tsx` and this page
// owns the validation config. `RequireAuth` (root layout) renders no page
// segment during prerender for anonymous sessions, so instant-navigation
// validation cannot run here (dev-only "Dropped segment" insight) — opt out.
// No visual/behavior change.
// See `node_modules/next/dist/docs/messages/instant-unrendered-segment.md`.
import type { Metadata } from "next";
import RoutinePage from "./routine.tsx";

export const instant = false;

export const metadata: Metadata = {
  title: "Board",
};

export default function Page(): React.ReactElement {
  return <RoutinePage />;
}
