import { expect, it } from "vitest";
import { kindOf } from "../lib/kind";

it.each([
  ["Dolo 650 Tablet", "tablet"],
  ["Pan-D Capsule PR", "tablet"],
  ["Evion 400mg Softgel", "tablet"],
  ["Silverex SSD Cream", "cream"],
  ["Azithral Eye Ointment", "cream"],
  ["Volini Gel", "cream"],
  ["Dolo Drops", "drops"],
  ["Vigamox Eye Drop", "drops"],
  ["Asthalin Syrup", "bottle"],
  ["Betadine 5 % Solution", "bottle"],
  ["Allegra Nasal Spray", "bottle"],
  ["Asthalin 100mcg Inhaler", "inhaler"],
  ["Asthalin Rotacaps", "inhaler"],
  ["Monocef-SB 1g Injection", "injection"],
  ["Rantac Injection for Suspension", "injection"],
  ["Betadine Powder", null],
])("%s looks like: %s", (brand, kind) => expect(kindOf(brand)).toBe(kind));
