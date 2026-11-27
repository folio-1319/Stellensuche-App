import Link from "next/link";
import { setzeStatus, speichereNotiz } from "@/app/actions";
import { Knopf } from "./Knopf";
import { STATUS, type Fund } from "@/lib/types";

const LABEL: Record<string, string> = {
  neu: "Neu", gemerkt: "Gemerkt", interessant: "Interessant", beworben: "Beworben", ausgeblendet: "Ausgeblendet",
};

function StatusKnopf({ id, status, aktiv }: { id: string; status: string; aktiv: boolean }) {
  return (
    <form action={setzeStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Knopf className={aktiv ? "chip aktiv" : "chip"}>{LABEL[status]}</Knopf>
    </form>
  );
}

export function FundKarte({ fund, mitNotiz = false }: { fund: Fund; mitNotiz?: boolean }) {
  const info = fund.info as { begriffe?: string[]; entfernung_km?: number | null; homeoffice?: boolean; externe_url?: string | null };
  return (
    <article className="karte">
      <div className="kopf">
        <div>
          <h3>
            <Link href={`/stelle/${fund.id}`}>{fund.titel}</Link>
          </h3>
          <p className="meta">
            {fund.firma} · {fund.ort}
            {typeof info.entfernung_km === "number" ? ` · ${info.entfernung_km} km` : ""}
            {info.homeoffice ? " · Homeoffice möglich" : ""}
          </p>
          <p className="meta">
            {fund.gehalt ? <>Gehalt: {fund.gehalt}{fund.gehalt_geschaetzt ? " (geschätzt)" : ""}</> : "Gehalt: keine Angabe"}
            {info.begriffe?.length ? ` · Begriffe: ${info.begriffe.join(", ")}` : ""}
          </p>
        </div>
        <span className="rang" title="Passung laut Radar">{fund.rang}</span>
      </div>
      <div className="aktionen">
        {STATUS.filter((s) => s !== "neu").map((s) => (
          <StatusKnopf key={s} id={fund.id} status={s} aktiv={fund.status === s} />
        ))}
        {fund.link && (
          <a className="chip" href={fund.link} target="_blank" rel="noreferrer">Anzeige ↗</a>
        )}
      </div>
      {mitNotiz && (
        <form action={speichereNotiz} className="notiz">
          <input type="hidden" name="id" value={fund.id} />
          <textarea name="notiz" defaultValue={fund.notiz} placeholder="Notiz" rows={2} />
          <label>
            Passung
            <select name="passung" defaultValue={fund.passung ?? ""}>
              <option value="">–</option>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>
            Reiz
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
