// Farbe und Symbol je Suchprofil. Farbe nach Reihenfolge (gut unterscheidbar),
// Symbol nach Stichwörtern in Name und Suchbegriffen.

const FARBEN = ["#ff6a1a", "#3ec7e0", "#a98bff", "#3ddc97", "#ff5fa2", "#ffd23f", "#6ea8ff", "#ff8f6b"];

const SYMBOLE: [RegExp, string][] = [
  [/geschäftsf|ceo|vorstand|general manager|managing director/i, "🧭"],
  [/werk|produktion|fertigung|plant|operations|betriebsleit/i, "🏭"],
  [/software|\bit\b|digital|informatik|daten|data|cloud/i, "💻"],
  [/vertrieb|sales|key account|verkauf|business development/i, "📈"],
  [/logistik|supply|lager|transport|spedition/i, "🚚"],
  [/einkauf|beschaffung|procurement/i, "🛒"],
  [/qualität|quality|qm\b|audit/i, "✅"],
  [/projekt|project|pmo/i, "📋"],
  [/personal|\bhr\b|human|recruit/i, "👥"],
  [/finanz|controlling|buchhalt|finance|kaufmännisch/i, "💶"],
  [/berat|consult/i, "💡"],
  [/energie|elektro|strom|solar/i, "⚡"],
  [/bau|immobil|architekt|facility/i, "🏗️"],
  [/forschung|entwicklung|r&d|labor|wissenschaft/i, "🔬"],
  [/marketing|kommunikation|presse|pr\b/i, "📣"],
  [/gesundheit|pflege|medizin|klinik|arzt/i, "🩺"],
  [/schul|lehr|bildung|trainer|weiterbildung/i, "🎓"],
  [/technik|technisch|ingenieur|instandhalt|wartung|maschinen/i, "⚙️"],
  [/leit|leiter|führung|head|director|manager/i, "🎯"],
];

export type ProfilStil = { farbe: string; symbol: string };

export function profilStil(p: { name: string; begriffe?: string[] }, index: number): ProfilStil {
  const text = [p.name, ...(p.begriffe ?? [])].join(" ");
  const symbol = SYMBOLE.find(([re]) => re.test(p.name))?.[1] ?? SYMBOLE.find(([re]) => re.test(text))?.[1] ?? "🎯";
  return { farbe: FARBEN[((index % FARBEN.length) + FARBEN.length) % FARBEN.length], symbol };
}

/** Map id -> Stil für eine nach erstellt_am sortierte Liste. */
export function profilStile(profile: { id: string; name: string; begriffe?: string[] }[]) {
  return new Map(profile.map((p, i) => [p.id, { name: p.name, ...profilStil(p, i) }]));
}
