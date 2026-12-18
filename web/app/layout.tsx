import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import PanelController from "../components/shell/PanelController";
import ChatPane from "../components/chat/ChatPane";
import { RefreshProvider } from "../components/routine/RefreshProvider";
import { AuthProvider, RequireAuth } from "../lib/auth-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The italic serif is the one expressive voice in the interface: index
// numbers, week labels, deadlines and derived values. Everything else stays
// Geist so the planner reads quietly.
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: "italic",
});

export const metadata: Metadata = {
  title: {
    default: "Routinely",
    template: "%s · Routinely",
  },
  description: "A gentler weekly routine planner.",
  applicationName: "Routinely",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <RequireAuth>
            {/* Single refresh bus (Task 5): the routine grid and the chat
                pane share one provider so chat `changes` refetch the grid. */}
            <RefreshProvider>
              <PanelController chat={<ChatPane />}>{children}</PanelController>
            </RefreshProvider>
          </RequireAuth>
        </AuthProvider>
      </body>
    </html>
  );
}
