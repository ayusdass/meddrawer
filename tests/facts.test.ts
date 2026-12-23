import { describe, expect, it } from "vitest";
import data from "../data/salts.json";
import { factsFor, SaltFacts } from "../lib/facts";

const row = (name: string, foodTiming: SaltFacts["foodTiming"], reviewed = true): SaltFacts => ({
  name,
  uses: ["Fever"],
  sideEffects: ["Nausea"],
  warnings: ["Ask first"],
  foodTiming,
  prescriptionOnly: false,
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

describe("data/salts.json", () => {
  it("has 100 different salts, all in the right shape", () => {
    expect(SaltFacts.array().parse(data)).toHaveLength(100);
    expect(new Set(data.map((salt) => salt.name)).size).toBe(100);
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
