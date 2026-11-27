import type { CSSProperties } from "react";
import Link from "next/link";
import { setzeStatus, speichereNotiz } from "@/app/actions";
import { Knopf } from "./Knopf";
import { STATUS, type Fund } from "@/lib/types";

const LABEL: Record<string, string> = {
  neu: "Neu", gemerkt: "Merken", interessant: "Interessant", beworben: "Beworben", ausgeblendet: "Ausblenden",
};

function StatusKnopf({ id, status, aktiv }: { id: string; status: string; aktiv: boolean }) {
  return (
    <form action={setzeStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Knopf className={aktiv ? "chip aktiv" : status === "ausgeblendet" ? "chip geist" : "chip"}>{LABEL[status]}</Knopf>
    </form>
  );
}

export function FundKarte({ fund, mitNotiz = false, profil }: { fund: Fund; mitNotiz?: boolean; profil?: { name: string; farbe: string; symbol: string } }) {
  const info = fund.info as { begriffe?: string[]; entfernung_km?: number | null; homeoffice?: boolean; portal?: string };
  const prozent = Math.min(100, Math.max(5, fund.rang));
  return (
    <article className={profil ? "karte hebt mit-profil" : "karte hebt"} style={profil ? ({ "--pf": profil.farbe } as CSSProperties) : undefined}>
      <div className="kopf">
        <div>
          <h3><Link href={`/stelle/${fund.id}`}>{fund.titel}</Link></h3>
          <p className="meta">
            {[fund.firma, fund.ort, typeof info.entfernung_km === "number" ? `${info.entfernung_km} km` : "", info.homeoffice ? "Homeoffice möglich" : ""]
              .filter(Boolean).join(" · ")}
          </p>
          <p className="meta">
            {fund.gehalt ? <>{fund.gehalt}{fund.gehalt_geschaetzt ? " (geschätzt)" : ""}</> : "Gehalt: keine Angabe"}
          </p>
          <div className="zeile" style={{ marginTop: 6 }}>
            {profil && <span className="badge profil" style={{ "--pf": profil.farbe } as CSSProperties}>{profil.symbol} {profil.name}</span>}
            <span className="badge">{fund.quelle === "arbeitsagentur" ? "Arbeitsagentur" : fund.quelle === "adzuna" ? "Adzuna" : fund.quelle}</span>
            {info.begriffe?.slice(0, 3).map((b) => <span key={b} className="badge">{b}</span>)}
          </div>
        </div>
        {fund.rang > 0 && (
          <span className="rang" style={{ ["--p" as string]: prozent }} title="Passung laut Radar"><span>{fund.rang}</span></span>
        )}
      </div>
      <div className="aktionen">
        {STATUS.filter((s) => s !== "neu").map((s) => (
          <StatusKnopf key={s} id={fund.id} status={s} aktiv={fund.status === s} />
        ))}
        {fund.link && <a className="knopf chip geist" href={fund.link} target="_blank" rel="noreferrer">Zur Anzeige ↗</a>}
      </div>
      {mitNotiz && (
        <form action={speichereNotiz} className="notiz">
          <input type="hidden" name="id" value={fund.id} />
          <textarea name="notiz" defaultValue={fund.notiz} placeholder="Notiz" rows={2} />
          <label>Passung
            <select name="passung" defaultValue={fund.passung ?? ""}>
              <option value="">–</option>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Reiz
            <select name="reiz" defaultValue={fund.reiz ?? ""}>
              <option value="">–</option>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <Knopf laeuft="Speichert…">Speichern</Knopf>
        </form>
      )}
    </article>
  );
}
