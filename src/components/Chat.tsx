"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { profilStil } from "@/lib/profilstil";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { chatSenden, karrierewegUebernehmen } from "@/app/actions";
import { auswahlVon, wegeVon, type Auswahl, type ChatNachricht, type Karriereweg } from "@/lib/types";

function Weg({ weg, index }: { weg: Karriereweg; index: number }) {
  const st = profilStil(weg, index);
  const [status, setStatus] = useState<"offen" | "laeuft" | "ok" | string>(weg.id ? "ok" : "offen");
  return (
    <div className="karte hebt mit-profil" style={{ margin: 0, "--pf": st.farbe } as CSSProperties}>
      <h3><span className="pf-symbol">{st.symbol}</span> {weg.name}</h3>
      <p>{weg.beschreibung}</p>
      <p className="meta">{weg.begruendung}</p>
      <p className="meta">
        {weg.begriffe.join(", ")} · {weg.ort ? `${weg.ort}, ${weg.umkreis_km} km` : "bundesweit"}{weg.remote ? " · Homeoffice" : ""}
        {weg.gehalt_ziel ? ` · ab ${weg.gehalt_ziel.toLocaleString("de-DE")} €` : ""}
      </p>
      <div className="aktionen">
        {status === "ok" ? (
          <Link href="/" className="knopf primaer">✓ Als Suchprofil gespeichert · Stellen ansehen →</Link>
        ) : (
          <button
            type="button"
            className="primaer"
            disabled={status === "laeuft"}
            onClick={async () => {
              setStatus("laeuft");
              const r = await karrierewegUebernehmen(weg);
              setStatus(r.fehler ?? "ok");
            }}
          >
            {status === "laeuft" ? "Speichert…" : "Diesen Weg nehmen"}
          </button>
        )}
        {status !== "offen" && status !== "laeuft" && status !== "ok" && <span className="fehler">{status}</span>}
      </div>
    </div>
  );
}

function Bausteine({ auswahl, senden }: { auswahl: Auswahl; senden: (t: string) => void }) {
  const [gewaehlt, setGewaehlt] = useState<string[]>([]);
  if (!auswahl.mehrfach) {
    return (
      <div className="bausteine">
        {auswahl.optionen.map((o) => <button key={o} type="button" className="chip baustein" onClick={() => senden(o)}>{o}</button>)}
      </div>
    );
  }
  const umschalten = (o: string) => setGewaehlt((g) => (g.includes(o) ? g.filter((x) => x !== o) : [...g, o]));
  return (
    <div className="bausteine">
      {auswahl.optionen.map((o) => (
        <button key={o} type="button" aria-pressed={gewaehlt.includes(o)} className={gewaehlt.includes(o) ? "chip baustein aktiv" : "chip baustein"} onClick={() => umschalten(o)}>
          {gewaehlt.includes(o) ? "✓ " : ""}{o}
        </button>
      ))}
      <button type="button" className="primaer" disabled={!gewaehlt.length} onClick={() => senden(gewaehlt.join(", "))}>Auswahl senden</button>
      <span className="meta">Mehrfachauswahl möglich</span>
    </div>
  );
}

export function Chat({ start, kiAn, autoStart = false }: { start: ChatNachricht[]; kiAn: boolean; autoStart?: boolean }) {
  const [nachrichten, setNachrichten] = useState(start);
  const [text, setText] = useState("");
  const [warte, setWarte] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();
  const liste = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    liste.current?.scrollTo({ top: liste.current.scrollHeight });
  }, [nachrichten, laeuft]);

  const senden = (inhalt: string | null) => {
    setFehler(null);
    setWarte(inhalt);
    setText("");
    starte(async () => {
      const r = await chatSenden(inhalt);
      if (r.fehler) {
        setFehler(r.fehler);
        if (inhalt) setText(inhalt);
      } else if (r.nachrichten) setNachrichten(r.nachrichten);
      setWarte(null);
      router.refresh();
    });
  };

  const gestartet = useRef(false);
  useEffect(() => {
    if (autoStart && kiAn && start.length === 0 && !gestartet.current) {
      gestartet.current = true;
      senden(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const letzte = nachrichten.at(-1);
  const letzteAuswahl = letzte?.rolle === "assistant" ? auswahlVon(letzte) : null;

  if (!kiAn) return <p className="fehler">Die KI ist ausgeschaltet. Setze KI_MODUS=lokal oder api.</p>;

  return (
    <div>
      <div className="chat" ref={liste}>
        {nachrichten.map((n) => (
          <div key={n.id} style={{ display: "contents" }}>
            <div className={n.rolle === "user" ? "blase ich" : "blase ki"}>{n.inhalt}</div>
            {wegeVon(n).length ? (
              <div className="wege">{wegeVon(n).map((w, i) => <Weg key={i} weg={w} index={i} />)}</div>
            ) : null}
          </div>
        ))}
        {!laeuft && letzteAuswahl && <Bausteine key={nachrichten.at(-1)!.id} auswahl={letzteAuswahl} senden={senden} />}
        {laeuft && warte && <div className="blase ich">{warte}</div>}
        {laeuft && <div className="blase ki tippt" aria-label="KI schreibt"><span /><span /><span /></div>}
      </div>
      {nachrichten.length === 0 && !laeuft ? (
        <div className="aktionen"><button type="button" className="primaer" onClick={() => senden(null)}>Gespräch beginnen</button></div>
      ) : (
        <form
          className="eingabe"
          onSubmit={(e) => { e.preventDefault(); if (text.trim()) senden(text); }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (text.trim() && !laeuft) senden(text); } }}
            placeholder={letzteAuswahl ? "Oder eigene Antwort schreiben …" : "Deine Antwort …"}
            rows={2}
            disabled={laeuft}
          />
          <button type="submit" className="primaer" disabled={laeuft || !text.trim()}>Senden</button>
        </form>
      )}
      {fehler && <p className="fehler">{fehler}</p>}
      {nachrichten.length >= 6 && !nachrichten.some((n) => wegeVon(n).length) && (
        <div className="aktionen">
          <button type="button" className="chip geist" disabled={laeuft} onClick={() => senden("Das reicht mir, bitte schlag mir jetzt passende Karrierewege vor.")}>
            Das reicht, zeig mir meine Wege
          </button>
        </div>
      )}
    </div>
  );
}
