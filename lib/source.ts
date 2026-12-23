const SOURCES: Record<string, string> = {
  "dailymed.nlm.nih.gov": "US label",
  "www.medicines.org.uk": "UK leaflet",
  "assets.hpra.ie": "Irish leaflet",
  "www.ema.europa.eu": "European leaflet",
  "cima.aemps.es": "Spanish leaflet",
  "base-donnees-publique.medicaments.gouv.fr": "French leaflet",
  "admin.greenbook.nafdac.gov.ng": "Nigerian leaflet",
  "www.efda.gov.et": "Ethiopian leaflet",
  "extranet.who.int": "World Health Organization leaflet",
};

/** What kind of official page a fact comes from, in plain words. */
export function sourceName(url: string): string {
  const name = SOURCES[new URL(url).hostname];
  if (!name) throw new Error(`Unknown source: ${url}`);
  return name;
}
