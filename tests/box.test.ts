import { describe, expect, it } from "vitest";
import data from "../data/salts.json";
import { expiryState, listedFor, sharedSalts, type BoxEntry } from "../lib/box";

const entry = (brand: string, salts: string[], uses: string[] = []): BoxEntry => ({
  id: brand,
  expiry: null,
  hasPhoto: false,
  uses,
  medicine: { id: 1, brand, manufacturer: "", maybeIncomplete: false, salts: salts.map((name) => ({ name, strength: null })) },
});
const withFacts = (brand: string, salt: string, form = "mouth") =>
  entry(brand, [salt], data.find((row) => row.name === salt && (row.form ?? "mouth") === form)!.uses);

describe("expiryState", () => {
  const today = new Date(2026, 11, 23);
  it.each([
    ["2026-11", "expired"],
    ["2026-12", "soon"], // good until the end of the month
    ["2027-03", "soon"],
    ["2027-04", "ok"],
    [null, "unknown"],
  ])("%s is %s", (expiry, state) => {
    expect(expiryState(expiry, today)).toBe(state);
  });
});

describe("listedFor", () => {
  const box = [
    withFacts("Dolo 650 Tablet", "paracetamol"),
    withFacts("Ciplox 500 Tablet", "ciprofloxacin"),
    withFacts("Montair 10 Tablet", "montelukast"),
    withFacts("Pan 40 Tablet", "pantoprazole"),
    withFacts("Cetzine Tablet", "cetirizine"),
    withFacts("Hepakind 300mg Tablet", "ursodeoxycholic acid"),
    withFacts("Telma 40 Tablet", "telmisartan"),
    withFacts("Silverex Cream", "silver sulfadiazine", "skin"),
    withFacts("Scabex Lotion", "permethrin", "skin"),
    withFacts("Refresh Tears", "carboxymethylcellulose", "eye"),
    withFacts("Flomist Nasal Spray", "fluticasone propionate", "nose"),
  ];
  const find = (text: string) => box.filter((item) => listedFor(item, text)).map((item) => item.medicine.brand);

  it("finds by use, in everyday words", () => {
    expect(find("acidity")).toEqual(["Pan 40 Tablet"]);
    expect(find("Allergy")).toEqual(["Cetzine Tablet", "Flomist Nasal Spray"]);
    expect(find("BP")).toEqual(["Telma 40 Tablet"]);
  });

  it("does not offer typhoid or hay fever medicine for a fever", () => {
    expect(find("fever")).toEqual(["Dolo 650 Tablet"]);
    expect(find("typhoid")).toEqual(["Ciplox 500 Tablet"]);
    expect(find("hay fever")).toContain("Flomist Nasal Spray");
    expect(find("hay fever")).not.toContain("Dolo 650 Tablet");
  });

  it("finds creams, drops and sprays", () => {
    // Not Pan 40, which is for heartburn, or the drops for burning eyes.
    expect(find("burn")).toEqual(["Silverex Cream"]);
    expect(find("itching")).toContain("Scabex Lotion");
    expect(find("dry eyes")).toEqual(["Refresh Tears"]);
    expect(find("blocked nose")).toContain("Flomist Nasal Spray");
  });

  it("finds by brand and ingredient, and lists all for no text", () => {
    expect(find("dolo")).toEqual(["Dolo 650 Tablet"]);
    expect(find("paracetamol")).toEqual(["Dolo 650 Tablet"]);
    expect(find("  ")).toHaveLength(box.length);
  });

  it("ignores our own notes about US labels", () => {
    expect(find("india")).toEqual([]);
    expect(find("problems")).toEqual([]);
  });
});

it("spots two medicines with the same ingredient", () => {
  const box = [
    entry("Dolo 650 Tablet", ["paracetamol"]),
    entry("Zerodol-P Tablet", ["aceclofenac", "paracetamol"]),
    entry("Clavam 625 Tablet", ["amoxicillin", "clavulanic acid"]),
    entry("Clav Tablet", ["potassium clavulanate"]),
    { ...entry("Dolo 650 Tablet", ["paracetamol"]), id: "second strip" },
  ];
  expect(sharedSalts(box)).toEqual([
    { salt: "paracetamol", brands: ["Dolo 650 Tablet", "Zerodol-P Tablet"] },
    { salt: "clavulanic acid", brands: ["Clavam 625 Tablet", "Clav Tablet"] },
  ]);
  // Two strips of the very same medicine are not a surprise.
  expect(sharedSalts([box[0], box[4]])).toEqual([]);
});
