export const STATUS = ["neu", "gemerkt", "interessant", "beworben", "ausgeblendet"] as const;
export type Status = (typeof STATUS)[number];

/** Person: allgemeine Angaben aus dem Chat. */
export type Person = {
  user_id: string;
  ueber_mich: string;
};

/** Ein Suchprofil = ein möglicher Karriereweg. */
export type Suchprofil = {
  id: string;
  user_id: string;
  name: string;
  beschreibung: string;
  begruendung: string;
  ort: string;
  umkreis_km: number;
  remote: boolean;
  begriffe: string[];
  gehalt_ziel: number | null;
  ausschluesse: string[];
  aktiv: boolean;
};

export type Fund = {
  id: string;
  user_id: string;
  suchprofil_id: string | null;
  quelle: string;
  ref: string | null;
  titel: string;
  firma: string;
  ort: string;
  link: string | null;
  gehalt: string | null;
  gehalt_geschaetzt: boolean;
  info: Record<string, unknown>;
  rang: number;
  status: Status;
  gefunden_am: string;
  notiz: string;
  passung: number | null;
  reiz: number | null;
  dedupe_key: string;
};

export const DOKUMENT_ARTEN = {
  lebenslauf: "Lebenslauf",
  anschreiben: "Anschreiben",
  zeugnis: "Zeugnis",
  sonstiges: "Sonstiges",
} as const;
export type DokumentArt = keyof typeof DOKUMENT_ARTEN;

export type Dokument = {
  id: string;
  art: DokumentArt;
  dateiname: string;
  pfad: string;
  groesse: number;
  text: string | null;
  hochgeladen_am: string;
};

export type ChatNachricht = {
  id: number;
  rolle: "user" | "assistant";
  inhalt: string;
  /** Karrierewege (Array) oder Antwortbausteine zur Frage (Objekt); in derselben jsonb-Spalte */
  vorschlaege: Karriereweg[] | Auswahl | null;
  erstellt_am: string;
};

export type Auswahl = { optionen: string[]; mehrfach: boolean };
export const wegeVon = (n: ChatNachricht): Karriereweg[] => (Array.isArray(n.vorschlaege) ? n.vorschlaege : []);
export const auswahlVon = (n: ChatNachricht): Auswahl | null =>
  n.vorschlaege && !Array.isArray(n.vorschlaege) && n.vorschlaege.optionen?.length ? n.vorschlaege : null;

export type Karriereweg = {
  /** gesetzt, sobald der Weg als Suchprofil gespeichert ist */
  id?: string;
  name: string;
  beschreibung: string;
  begruendung: string;
  begriffe: string[];
  ort: string;
  umkreis_km: number;
  remote: boolean;
  gehalt_ziel: number | null;
  ausschluesse: string[];
};
