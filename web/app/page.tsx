import { redirect } from "next/navigation";

// Task 12-E: `RequireAuth` (root layout) renders no page segment during
// prerender for anonymous sessions, so instant-navigation validation cannot
// run for this route (dev-only "Dropped segment" insight). Opt out; the
// redirect behavior is unchanged.
// See `node_modules/next/dist/docs/messages/instant-unrendered-segment.md`.
export const instant = false;

export default function Home() {
  redirect("/routine");
}
