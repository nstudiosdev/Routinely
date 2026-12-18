import { redirect } from "next/navigation";

// The standalone Tasks route was folded into the board's Tasks popup; keep
// old bookmarks working by forwarding them to the board.
export const instant = false;

export default function TasksRedirect(): never {
  redirect("/routine");
}
