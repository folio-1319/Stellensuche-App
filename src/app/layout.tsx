import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getUser } from "@/lib/supabase/server";
import { abmelden } from "./actions";
import { Effekte } from "@/components/Effekte";
import { NavLinks, ZurueckKnopf } from "@/components/Navigation";

export const metadata: Metadata = {
  title: "Stellenradar",
  description: "Stellensuche mit Karriere-Assistent",
};

function RadarLogo() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="13" fill="none" stroke="#34343a" strokeWidth="2" />
      <circle cx="15" cy="15" r="7" fill="none" stroke="#26262a" strokeWidth="2" />
      <g className="sweep">
        <path d="M15 15L15 2A13 13 0 0 1 26 8z" fill="#ff6a1a" opacity=".35" />
        <line x1="15" y1="15" x2="26" y2="8" stroke="#ff6a1a" strokeWidth="2" strokeLinecap="round" />
      </g>
      <circle cx="20" cy="20" r="2" fill="#ff8a3d" />
    </svg>
  );
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { supabase, user } = await getUser();
  const { count } = user ? await supabase.from("suchprofile").select("id", { count: "exact", head: true }) : { count: 0 };
  const voll = (count ?? 0) > 0;
  return (
    <html lang="de">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Effekte />
        <header className="leiste">
          <Link href="/" className="logo"><RadarLogo /> Stellenradar</Link>
          {user && (
            <nav>
              {voll && <NavLinks />}
              <form action={abmelden}>
                <button type="submit">Abmelden</button>
              </form>
            </nav>
          )}
        </header>
        <main>
          {user && voll && <div className="unterleiste"><ZurueckKnopf /></div>}
          {children}
        </main>
      </body>
    </html>
  );
}
