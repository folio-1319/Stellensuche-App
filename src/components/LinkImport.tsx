import { linkImportieren } from "@/app/actions";
import { Knopf } from "./Knopf";

export function LinkImport({ suchprofil, zurueck }: { suchprofil?: string; zurueck: string }) {
  return (
    <form action={linkImportieren} className="eingabe">
      <input type="hidden" name="suchprofil" value={suchprofil ?? ""} />
      <input type="hidden" name="zurueck" value={zurueck} />
      <input type="url" name="link" required placeholder="Link einer Anzeige einfügen (StepStone, Indeed, XING …)" />
      <Knopf laeuft="Liest Anzeige…" className="primaer">Übernehmen</Knopf>
    </form>
  );
}
