import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getUser } from "@/lib/supabase/server";
import { abmelden } from "./actions";

export const metadata: Metadata = {
  title: "Stellenradar",
  description: "Stellensuche über die Jobbörse der Bundesagentur für Arbeit",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user } = await getUser();
  return (
    <html lang="de">
      <body>
        <header className="leiste">
          <Link href="/" className="logo">Stellenradar</Link>
          {user && (
            <nav>
              <Link href="/">Radar</Link>
              <Link href="/merkliste">Merkliste</Link>
              <Link href="/profil">Profil</Link>
              <form action={abmelden}>
                <button type="submit" className="link">Abmelden</button>
              </form>
            </nav>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
