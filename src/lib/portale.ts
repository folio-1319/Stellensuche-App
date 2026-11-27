// Fertige Such-Links zu Portalen ohne offene Schnittstelle. Die Suche öffnet sich dort im Browser.
export type PortalLink = { portal: string; url: string };

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function portalLinks(begriff: string, ort: string, umkreis: number): PortalLink[] {
  const q = encodeURIComponent(begriff);
  const l = encodeURIComponent(ort);
  const r = Math.max(0, umkreis || 0);
  const links: PortalLink[] = [
    {
      portal: "StepStone",
      url: ort
        ? `https://www.stepstone.de/jobs/${slug(begriff)}/in-${slug(ort)}?radius=${r}`
        : `https://www.stepstone.de/jobs/${slug(begriff)}`,
    },
    { portal: "Indeed", url: `https://de.indeed.com/jobs?q=${q}${ort ? `&l=${l}&radius=${r}` : ""}` },
    { portal: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?keywords=${q}${ort ? `&location=${l}` : "&location=Deutschland"}` },
    { portal: "XING", url: `https://www.xing.com/jobs/search?keywords=${q}${ort ? `&location=${l}&radius=${r}` : ""}` },
    { portal: "Arbeitsagentur", url: `https://www.arbeitsagentur.de/jobsuche/suche?angebotsart=1&was=${q}${ort ? `&wo=${l}&umkreis=${r}` : ""}` },
  ];
  return links;
}
