"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  ["/", "Stellen"],
  ["/merkliste", "Merkliste"],
  ["/profile", "Suchprofile"],
  ["/start", "Assistent"],
  ["/unterlagen", "Unterlagen"],
] as const;

export function NavLinks() {
  const pfad = usePathname();
  return (
    <>
      {LINKS.map(([href, label]) => {
        const aktiv = href === "/" ? pfad === "/" : pfad.startsWith(href);
        return (
          <Link key={href} href={href} className={aktiv ? "aktiv" : ""}>{label}</Link>
        );
      })}
    </>
  );
}

export function ZurueckKnopf() {
  const router = useRouter();
  const pfad = usePathname();
  if (pfad === "/" || pfad === "/login") return null;
  return (
    <button
      type="button"
      className="geist"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      aria-label="Zurück"
    >
      ← Zurück
    </button>
  );
}
