import { expect, test } from "@playwright/test";
import { openScan } from "./open";

const nonceOf = (csp: string) => csp.match(/'nonce-([^']+)'/)?.[1];

test("sends the security headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  const csp = headers["content-security-policy"];
  const scripts = csp.split(";").find((rule) => rule.trim().startsWith("script-src "))!;
  expect(scripts).toContain("'nonce-");
  expect(scripts).not.toContain("unsafe");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(headers).not.toHaveProperty("x-powered-by");

  // A new nonce each time, or an attacker could reuse one.
  const again = (await request.get("/")).headers()["content-security-policy"];
  expect(nonceOf(again)).not.toBe(nonceOf(csp));

  for (const path of ["/", "/api/search", "/missing"]) {
    const sent = (await request.get(path)).headers();
    expect(sent["strict-transport-security"]).toMatch(/max-age=\d{8}/);
    expect(sent["x-content-type-options"]).toBe("nosniff");
    expect(sent["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    for (const off of ["camera=()", "microphone=()", "geolocation=()"]) {
      expect(sent["permissions-policy"]).toContain(off);
    }
  }
});

test("works under its own rules, and shows a hostile brand as text", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("dialog", (dialog) => {
    problems.push("a script ran");
    void dialog.dismiss();
  });

  const brand = "<img src=x onerror=alert(1)>";
  const medicine = { id: 1, brand, manufacturer: brand, salts: [{ name: brand, strength: null }], maybeIncomplete: false };
  await page.route("**/api/scan", (route) => route.fulfill({ json: { matches: [medicine], expiry: null } }));
  await page.route("**/api/medicine/**", (route) =>
    route.fulfill({ json: { medicine, facts: [], unknown: [brand], foodTiming: "ask" } }),
  );
  await page.goto("/");
  const buffer = await page.locator(".stage").screenshot();
  await openScan(page);

  // The camera is turned off for scripts. Choosing a photo must still work.
  const chooser = page.waitForEvent("filechooser");
  await page.getByText("Photograph your medicine", { exact: true }).last().click();
  await (await chooser).setFiles({ name: "strip.png", mimeType: "image/png", buffer });

  await page.getByRole("button", { name: brand }).click();
  await expect(page.getByRole("heading", { name: brand }).first()).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("accepts uploads from its own page and refuses other sites", async ({ page, request }) => {
  await page.goto("/");
  // Not a photo, so the real server stops at 400 without needing Gemini or the database.
  const own = await page.evaluate(async () => {
    const body = new FormData();
    body.set("photo", new File(["not a photo"], "a.jpg", { type: "image/jpeg" }));
    return (await fetch("/api/scan", { method: "POST", body })).status;
  });
  expect(own).toBe(400);
  const other = await request.post("/api/scan", { headers: { origin: "https://evil.test" }, multipart: {} });
  expect(other.status()).toBe(403);
});

test("is honest up front, and asks search engines not to list it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No pharmacist has checked it")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
