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
  ["Asthalin Respirator Solution", "other"],
  ["Aster-X Mouth Wash", "other"],
  ["Ciplox Eye/Ear Drops", "other"],
  ["Ciplox Eye Ointment", "other"],
  ["Candid-V Gel", "other"], // vaginal
  ["Azopt Opthalmic Suspension", "other"], // spelled this way in the list
  ["Budebest Nebuliser Suspension", "other"],
  ["Candid 100 Vaginal Tablet", "other"],
  ["Avaxim 80U Pediatric Vaccine", "injection"],
  ["Amlenox Oral Paste", "other"],
  // Not clear from the name, so never treated as a tablet.
  ["Atarax Drops", "other"],
  ["Actrapid HM 100IU/ml Penfill", "other"],
])("%s is %s", (brand, form) => {
  expect(formOf(medicine(brand))).toBe(form);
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
