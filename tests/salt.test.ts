import { describe, expect, it } from "vitest";
import { parseSalt, sameSalt, sameStrength } from "../lib/salt";

describe("parseSalt", () => {
  it("reads name and strength in dataset and strip formats", () => {
    expect(parseSalt("Amoxycillin  (500mg) ")).toEqual({ name: "amoxicillin", strength: "500mg" });
    expect(parseSalt("Amoxicillin 500 MG")).toEqual({ name: "amoxicillin", strength: "500mg" });
    expect(parseSalt("Paracetamol")).toEqual({ name: "paracetamol", strength: null });
  });

  it("maps spelling variants to one name, also inside longer names", () => {
    expect(parseSalt("Acetaminophen (650mg)")!.name).toBe("paracetamol");
    expect(parseSalt("Paracetamol/Acetaminophen (650mg)")!.name).toBe("paracetamol");
    expect(parseSalt("Lignocaine Hydrochloride (2% w/v)")).toEqual({
      name: "lidocaine hydrochloride",
      strength: "2%w/v",
    });
  });

  it("drops the pharmacopoeia mark printed on strips", () => {
    expect(parseSalt("Paracetamol IP 650 mg")).toEqual({ name: "paracetamol", strength: "650mg" });
  });

  it("keeps digits that belong to the name", () => {
    expect(parseSalt("Vitamin D3 60,000 IU")).toEqual({ name: "vitamin d3", strength: "60000iu" });
    expect(parseSalt("Vitamin B12")).toEqual({ name: "vitamin b12", strength: null });
  });

  it("keeps the volume of a liquid strength", () => {
    expect(parseSalt("Paracetamol (250mg/5ml)")!.strength).toBe("250mg/5ml");
  });

  it("reads the dataset's gm and NA", () => {
    expect(parseSalt("Ceftriaxone (1gm)")!.strength).toBe("1g");
    expect(parseSalt("Ceftriaxone 1 GM")!.strength).toBe("1g");
    expect(parseSalt("Sodium Chloride (NA)")).toEqual({ name: "sodium chloride", strength: null });
  });

  it("returns null when there is no name", () => {
    expect(parseSalt("  ")).toBeNull();
    expect(parseSalt("500mg")).toBeNull();
  });
});

describe("sameStrength", () => {
  it("compares across units", () => {
    expect(sameStrength("0.5g", "500mg")).toBe(true);
    expect(sameStrength("0.05mg", "50mcg")).toBe(true);
    expect(sameStrength("500mg", "650mg")).toBe(false);
  });

  it("does not treat a liquid and a tablet as equal", () => {
    expect(sameStrength("250mg/5ml", "250mg")).toBe(false);
  });

  it("treats an unreadable strength as no conflict", () => {
    expect(sameStrength(null, "650mg")).toBe(true);
    expect(sameStrength("650mg", null)).toBe(true);
  });
});

describe("sameSalt", () => {
  it("ignores a form word that only one side has", () => {
    expect(sameSalt("metformin hydrochloride", "metformin")).toBe(true);
    expect(sameSalt("amoxicillin", "amoxicillin trihydrate")).toBe(true);
    expect(sameSalt("pantoprazole sodium sesquihydrate", "pantoprazole")).toBe(true);
  });

  it("keeps two different forms apart", () => {
    expect(sameSalt("metoprolol succinate", "metoprolol tartrate")).toBe(false);
    expect(sameSalt("diclofenac sodium", "diclofenac potassium")).toBe(false);
  });

  it("keeps different medicines apart", () => {
    expect(sameSalt("cetirizine hydrochloride", "levocetirizine")).toBe(false);
    expect(sameSalt("insulin glargine", "insulin")).toBe(false);
    expect(sameSalt("vitamin d3", "vitamin")).toBe(false);
    expect(sameSalt("betamethasone valerate", "betamethasone")).toBe(false);
  });
});
