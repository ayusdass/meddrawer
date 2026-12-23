const SOURCES: Record<string, string> = {
  "dailymed.nlm.nih.gov": "US label",
  "www.medicines.org.uk": "UK leaflet",
  "assets.hpra.ie": "Irish leaflet",
  "www.ema.europa.eu": "European leaflet",
};

/** What kind of official page a fact comes from, in plain words. */
export function sourceName(url: string): string {
  const name = SOURCES[new URL(url).hostname];
  if (!name) throw new Error(`Unknown source: ${url}`);
  return name;
}
