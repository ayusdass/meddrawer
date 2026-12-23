import { describe, expect, it } from "vitest";
import data from "../data/salts.json";
import { explain, factsFor, SaltFacts } from "../lib/facts";
import { sourceName } from "../lib/source";

const row = (name: string, foodTiming: SaltFacts["foodTiming"], reviewed = true): SaltFacts => ({
  name,
  uses: ["Fever"],
  sideEffects: ["Nausea"],
  warnings: ["Ask first"],
  foodTiming,
  prescriptionOnly: false,
  form: "mouth",
  sourceUrl: "https://example.com",
  reviewed,
});
const rows = [
  row("alpha", "after"),
  row("beta", "after"),
  row("gamma", "before"),
  row("delta", "after", false),
];
const look = (...names: string[]) =>
  factsFor(names.map((name) => ({ name, strength: null })), rows);

describe("factsFor", () => {
  it("gives the timing when every salt agrees", () => {
    expect(look("alpha", "beta").foodTiming).toBe("after");
    expect(look("alpha", "beta").facts.map((f) => f.name)).toEqual(["alpha", "beta"]);
  });

  it("says ask when salts disagree, or there are none", () => {
    expect(look("alpha", "gamma").foodTiming).toBe("ask");
    expect(look().foodTiming).toBe("ask");
  });

  it("lists an unknown salt and says ask", () => {
    const result = look("alpha", "mystery");
    expect(result.unknown).toEqual(["mystery"]);
    expect(result.facts.map((f) => f.name)).toEqual(["alpha"]);
    expect(result.foodTiming).toBe("ask");
  });

  it("never shows the timing of an unreviewed salt", () => {
    const result = look("delta");
    expect(result.foodTiming).toBe("ask");
    expect(result.facts[0].foodTiming).toBe("ask");
  });

  it("finds a salt printed with its form", () => {
    expect(look("alpha hydrochloride").facts[0].name).toBe("alpha");
  });
});

describe("sourceName", () => {
  it.each([
    ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1", "US label"],
    ["https://www.medicines.org.uk/emc/files/pil.1.pdf", "UK leaflet"],
    ["https://assets.hpra.ie/products/Human/1/a.pdf", "Irish leaflet"],
    ["https://www.ema.europa.eu/en/documents/referral/a.pdf", "European leaflet"],
    ["https://cima.aemps.es/cima/dochtml/p/1/P_1.html", "Spanish leaflet"],
  ])("%s is a %s", (url, name) => {
    expect(sourceName(url)).toBe(name);
  });

  it("knows every source in the data", () => {
    for (const { sourceUrl } of data) expect(() => sourceName(sourceUrl)).not.toThrow();
  });
});

describe("data/salts.json", () => {
  it("has one row for each salt and form", () => {
    const rows = SaltFacts.array().parse(data);
    const count = (form: string) => rows.filter((row) => row.form === form).length;
    expect({ skin: count("skin"), eye: count("eye"), nose: count("nose"), inhaler: count("inhaler") }).toEqual({
      skin: 38,
      eye: 31,
      nose: 7,
      inhaler: 11,
    });
    expect(count("mouth") + count("injection")).toBe(434);
    expect(new Set(rows.map((row) => `${row.name} ${row.form}`)).size).toBe(rows.length);
  });

  it.each([
    ["Vigamox Eye Drops", "moxifloxacin", "eye"],
    ["Flomist Nasal Spray", "fluticasone propionate", "nose"],
    ["Flohale 125 Inhaler", "fluticasone propionate", "inhaler"],
    ["Domstal 10mg Tablet", "domperidone", "mouth"],
    ["Meromac 1000mg Injection", "meropenem", "injection"],
    ["Ornida 500mg Tablet", "ornidazole", "mouth"],
    ["Fucidin Cream", "fusidic acid", "skin"],
    ["Calpol Drops", "paracetamol", "mouth"],
  ])("explains %s", (brand, name, form) => {
    const found = explain({ brand, salts: [{ name, strength: null }] });
    expect(found).toMatchObject({ form, unknown: [] });
    expect(found.facts).toHaveLength(1);
  });

  it("uses each row only for its own form", () => {
    const medicine = (brand: string, ...names: string[]) => ({
      brand,
      salts: names.map((name) => ({ name, strength: null })),
    });
    const tablet = explain(medicine("Voveran Tablet", "diclofenac"));
    const gel = explain(medicine("Voveran Gel", "diclofenac diethylamine"));
    expect([tablet.form, gel.form]).toEqual(["mouth", "skin"]);
    expect(gel.facts).toHaveLength(1);
    expect(gel.facts[0].uses).not.toEqual(tablet.facts[0].uses);

    const cosvate = explain(medicine("Cosvate-Gm Cream", "clobetasol", "gentamicin"), [
      { name: "miconazole nitrate", strength: "2%w/w" }, // printed on the strip, missing from our list
    ]);
    expect(cosvate.facts.map((row) => row.name)).toEqual(["clobetasol", "gentamicin", "miconazole"]);
    expect(explain(medicine("Silverex SSD Cream", "chlorhexidine gluconate", "silver sulfadiazine")).unknown).toEqual([]);

    // A gel we know nothing about may be swallowed, so it is not called a skin medicine.
    expect(explain(medicine("Pepsigard Gel", "sucralfate"))).toMatchObject({ form: "other", facts: [] });
  });

  it.each(data)("$name has a source and gives no dose or time of day", (salt) => {
    expect(salt.sourceUrl).toMatch(/^https:\/\//);
    expect([...salt.uses, ...salt.sideEffects, ...salt.warnings].join(" ")).not.toMatch(
      /\b(one|two|\d+)\s+(tablet|pill|capsule)s?\b|\b(morning|evening|night)\b/i,
    );
  });

  it("uses the names our brand import produces", async () => {
    const { parseSalt } = await import("../lib/salt");
    for (const { name } of data) expect(parseSalt(name)?.name).toBe(name);
  });
});
