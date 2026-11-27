export const STATUS = ["neu", "gemerkt", "interessant", "beworben", "ausgeblendet"] as const;
export type Status = (typeof STATUS)[number];

export type Profil = {
  user_id: string;
  ort: string;
  umkreis_km: number;
  remote: boolean;
  begriffe: string[];
  gehalt_ziel: number | null;
  ausschluesse: string[];
  beschreibung: string;
};

export type Fund = {
  id: string;
  user_id: string;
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
