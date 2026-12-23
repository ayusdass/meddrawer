import { expect, it } from "vitest";
import { formOf } from "../lib/form";

const medicine = (brand: string, salts: string[] = []) => ({
  brand,
  salts: salts.map((name) => ({ name, strength: null })),
});

it.each([
  ["Dolo 650 Tablet", "mouth"],
  ["Omez 20 Capsule", "mouth"],
  ["Atarax Syrup", "mouth"],
  ["Azee 100mg Dry Syrup Peppermint", "mouth"],
  ["Augpen -DS Suspension", "mouth"],
  ["Monocef 1gm Injection", "injection"],
  ["Cosvate-Gm Cream", "skin"],
  ["Silverex SSD Cream", "skin"],
  ["Cosvate-S Ointment", "skin"],
  ["V Bec 0.05% Lotion", "skin"],
  ["Alscab Soap", "skin"],
  ["Allyzole Shampoo", "skin"],
  ["AF -C Dusting Powder", "skin"],
  ["Danzol CT Scalp Solution", "skin"],
  ["Aspagol Powder Husk Orange", "other"], // swallowed
  ["Asthalin Respirator Solution", "inhaler"],
  ["Aster-X Mouth Wash", "other"],
  ["Ciplox Eye/Ear Drops", "eye"],
  ["Ciplox Eye Ointment", "eye"],
  ["Refresh Tears", "eye"],
  ["Otogesic Ear Drops", "other"],
  ["Otrivin Nasal Spray", "nose"],
  ["Asthalin 100mcg Inhaler", "inhaler"],
  ["Foracort 200 Rotacap", "inhaler"],
  ["Eye Care Tablet", "other"], // not clear which
  ["Candid-V Gel", "other"], // vaginal
  ["Azopt Opthalmic Suspension", "eye"], // spelled this way in the list
  ["Budebest Nebuliser Suspension", "inhaler"],
  ["Candid 100 Vaginal Tablet", "other"],
  ["Avaxim 80U Pediatric Vaccine", "injection"],
  ["Amlenox Oral Paste", "other"],
  // Not clear from the name, so never treated as a tablet.
  ["Atarax Drops", "other"],
  ["Actrapid HM 100IU/ml Penfill", "other"],
])("%s is %s", (brand, form) => {
  expect(formOf(medicine(brand))).toBe(form);
});

it("knows drops for the mouth by their salt, and never guesses", () => {
  expect(formOf(medicine("Calpol Drops", ["paracetamol"]))).toBe("mouth");
  expect(formOf(medicine("Calpol Ear Drops", ["paracetamol"]))).toBe("other");
  expect(formOf(medicine("Ciplox Drops", ["ciprofloxacin"]))).toBe("other"); // eye, ear or mouth
});

it("knows an antiseptic solution by its salt", () => {
  expect(formOf(medicine("Betadine 10% Solution", ["povidone iodine"]))).toBe("skin");
  expect(formOf(medicine("Betadine 2% Gargle Mint", ["povidone iodine"]))).toBe("other");
  expect(formOf(medicine("Amgargl", ["povidone iodine"]))).toBe("other");
  expect(formOf(medicine("Betadine Vaginal Pessary", ["povidone iodine"]))).toBe("other");
});

it("knows a hair solution by its salt", () => {
  expect(formOf(medicine("Mintop 5% Solution", ["minoxidil"]))).toBe("skin");
  expect(formOf(medicine("Mintop 5mg Tablet", ["minoxidil"]))).toBe("mouth");
});

it.each([
  ["Asticid Gel", ["magaldrate", "simethicone"]], // swallowed for acidity
  ["Anabel Liquid Gel", ["choline salicylate", "lidocaine"]], // mouth ulcers
  ["Dentonex M Gel", ["chlorhexidine gluconate", "metronidazole"]], // gums
  ["Ano Metrogyl Cream", ["lidocaine", "metronidazole"]], // piles
  ["Anovate Cream", ["beclometasone", "phenylephrine"]], // piles
  ["Evalon Cream", ["estriol"]], // vaginal
])("%s is not for the skin", (brand, salts) => {
  expect(formOf(medicine(brand, salts))).toBe("other");
});
