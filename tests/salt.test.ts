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

  it("drops the mark when it is written with dots", () => {
    for (const printed of ["Paracetamol I.P. 650 mg", "Paracetamol I.P (650mg)", "Paracetamol B.P. 650mg"]) {
      expect(parseSalt(printed)).toEqual({ name: "paracetamol", strength: "650mg" });
    }
  });

  it("takes the salt the strength is stated for", () => {
    const amoxicillin = { name: "amoxicillin", strength: "500mg" };
    for (const printed of ["equivalent to", "eq. to", "Eq to", "equiv. to"]) {
      expect(parseSalt(`Amoxycillin Trihydrate IP ${printed} Amoxycillin (500 mg)`)).toEqual(amoxicillin);
    }
    expect(parseSalt("Amoxycillin Trihydrate IP eq. to (500 mg)")).toEqual({
      name: "amoxicillin trihydrate",
      strength: "500mg",
    });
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

  it("accepts a number whose unit or end is torn off, when it still fits", () => {
    expect(sameStrength("500", "500mg")).toBe(true);
    expect(sameStrength("1", "125mg")).toBe(true);
    expect(sameStrength("125mg", "25")).toBe(true);
    expect(sameStrength("500", "250mg")).toBe(false);
    expect(sameStrength("5", "10mg/5ml")).toBe(false);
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

  it("matches a strip that gives the strength as the plain salt", () => {
    // "Escitalopram Oxalate IP eq. to Escitalopram 10 mg" is read as escitalopram.
    for (const listed of ["escitalopram oxalate", "olmesartan medoxomil", "cefpodoxime proxetil", "cefuroxime axetil"]) {
      expect(sameSalt(listed.split(" ")[0], listed)).toBe(true);
    }
  });

  it("knows the names strips use for clavulanic acid", () => {
    for (const printed of ["potassium clavulanate", "clavulanate potassium", "potassium clavulanate diluted"]) {
      expect(sameSalt(printed, "clavulanic acid")).toBe(true);
      expect(sameSalt("clavulanic acid", printed)).toBe(true);
    }
    expect(sameSalt("potassium clavulanate", "potassium chloride")).toBe(false);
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
