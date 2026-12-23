import { expect, it } from "vitest";
import { formOf } from "../lib/form";

it.each([
  ["Dolo 650 Tablet", "mouth"],
  ["Omez 20 Capsule", "mouth"],
  ["Atarax Syrup", "mouth"],
  ["Azee 100mg Dry Syrup Peppermint", "mouth"],
  ["Augpen -DS Suspension", "mouth"],
  ["Monocef 1gm Injection", "injection"],
  ["Volini Gel", "other"],
  ["Ciplox Eye/Ear Drops", "other"],
  ["Azopt Opthalmic Suspension", "other"], // spelled this way in the list
  ["Budebest Nebuliser Suspension", "other"],
  ["Candid 100 Vaginal Tablet", "other"],
  ["Avaxim 80U Pediatric Vaccine", "injection"],
  ["Amlenox Oral Paste", "other"],
  // Not clear from the name, so never treated as a tablet.
  ["Atarax Drops", "other"],
  ["Actrapid HM 100IU/ml Penfill", "other"],
])("%s is %s", (brand, form) => {
  expect(formOf(brand)).toBe(form);
});
