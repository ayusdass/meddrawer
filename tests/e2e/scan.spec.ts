import { randomFillSync } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openScan } from "./open";

const match = (id: number, brand: string, salts: object[], maybeIncomplete = false) => ({
  id,
  brand,
  manufacturer: "Test Ltd",
  salts,
  maybeIncomplete,
});
const paracetamol = { name: "paracetamol", strength: "325mg" };
const aceclofenac = { name: "aceclofenac", strength: "100mg" };
const zerodol = match(1, "Zerodol-SP Tablet", [aceclofenac, paracetamol], true);
const dolo = match(2, "Dolo 650 Tablet", [{ name: "paracetamol", strength: "650mg" }]);

const facts = (changes: object = {}) => ({
  name: "paracetamol",
  uses: ["Fever and pain"],
  sideEffects: ["A skin rash, rarely"],
  warnings: ["Too much can harm the liver."],
  foodTiming: "either",
  prescriptionOnly: false,
  sourceUrl: "https://dailymed.nlm.nih.gov/x",
  reviewed: true,
  ...changes,
});

/** A PNG of random grey dots, which is as hard to compress as a photo gets. */
function noisePng(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per dot; the zeros after it mean greyscale
  const pixels = randomFillSync(Buffer.alloc((width + 1) * height));
  for (let y = 0; y < height; y++) pixels[y * (width + 1)] = 0;
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels, { level: 1 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const small = { name: "strip.png", mimeType: "image/png", buffer: noisePng(40, 30) };
const photo = (page: Page) => page.getByLabel("Choose a photo");
const result = (page: Page) => page.getByRole("region", { name: "Result" });
const nameBox = (page: Page) => page.getByLabel("Medicine name");

async function mockScan(page: Page, matches: object[], status = 200, error?: string) {
  await page.route("**/api/scan", (route) =>
    route.fulfill({ status, json: error ? { error } : { name: "ZERODOL-SP", matches, expiry: "2099-08" } }),
  );
}
async function mockMedicine(page: Page, result: object) {
  await page.route("**/api/medicine/**", (route) => route.fulfill({ json: { form: "mouth", ...result } }));
}

test("shrinks a 12 MP photo to under 2 MB", async ({ page }) => {
  test.slow(); // a busy machine needs a while for a photo this size
  await mockScan(page, [dolo]);
  // Playwright cannot see files inside a form, so note them as the page sends them.
  await page.addInitScript(() => {
    const send = window.fetch;
    window.fetch = async (input, init) => {
      if (init?.body instanceof FormData) {
        const file = init.body.get("photo") as File;
        const { width, height } = await createImageBitmap(file);
        Object.assign(window, { sent: { size: file.size, type: file.type, width, height } });
      }
      return send(input, init);
    };
  });
  await openScan(page);
  await photo(page).setInputFiles({ ...small, buffer: noisePng(4000, 3000) });
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible({ timeout: 40_000 });
  const sent = await page.evaluate(() => (window as unknown as { sent: File & DOMRect }).sent);
  expect(sent).toMatchObject({ type: "image/jpeg", width: 1600, height: 1200 });
  expect(sent.size).toBeLessThan(2 * 1024 * 1024);
});

test("says where the photo goes before the first scan", async ({ page }) => {
  await openScan(page);
  const notice = page.getByTestId("photo-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Google");
  await expect(notice).toContainText("only the medicine");
  await expect(notice).toContainText("prescription");
  await expect(notice).toContainText("name on it");
});

test("offers the camera and the gallery on a phone, and one button on a laptop", async ({ page, browser }) => {
  await mockScan(page, [dolo]);
  await openScan(page);
  const camera = page.getByLabel("Take a photo");
  await expect(page.getByText("Take a photo")).toBeVisible();
  await expect(page.getByText("Choose a photo")).toBeVisible();
  await expect(camera).toHaveAttribute("capture", "environment");
  await expect(photo(page)).not.toHaveAttribute("capture");
  await camera.setInputFiles(small);
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();

  const laptop = await browser.newPage({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 } });
  await openScan(laptop);
  await expect(laptop.getByText("Choose a photo")).toBeVisible();
  await expect(laptop.getByText("Take a photo")).toBeHidden();
  await laptop.close();
});

test("explains nothing until a match is chosen, then shows the full result", async ({ page }) => {
  await mockScan(page, [zerodol, dolo]);
  await mockMedicine(page, {
    medicine: zerodol,
    facts: [facts({ prescriptionOnly: true })],
    unknown: ["aceclofenac"],
    foodTiming: "ask",
  });
  await openScan(page);
  await photo(page).setInputFiles(small);

  const choice = page.getByRole("button", { name: /Zerodol-SP/ });
  await expect(choice).toContainText("aceclofenac 100mg");
  await expect(result(page).getByText("Fever and pain")).toHaveCount(0);

  await choice.click();
  await expect(page.getByRole("heading", { name: "Zerodol-SP Tablet" })).toBeVisible();
  for (const text of [
    "Fever and pain",
    "A skin rash, rarely",
    "Too much can harm the liver.",
    "Ask your pharmacist whether to take it before or after food",
    "Your doctor's advice comes first.",
    "This medicine may contain more ingredients than shown. Check the pack.",
    "Do not reuse leftovers without asking a doctor.",
    "Ask your pharmacist about this ingredient.",
    "Expires 08/2099",
  ]) {
    await expect(result(page).getByText(text)).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "aceclofenac" })).toBeVisible();
});

test("shows one step at a time, with a way back that keeps the typed name", async ({ page }) => {
  await page.route("**/api/search**", (route) => route.fulfill({ json: { matches: [dolo] } }));
  await mockMedicine(page, { medicine: dolo, facts: [facts()], unknown: [], foodTiming: "either" });
  await openScan(page);
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await nameBox(page).fill("dolo");
  await nameBox(page).press("Enter");
  await expect(page.getByText("type more of the name")).toBeVisible();
  await expect(nameBox(page)).toBeHidden();
  await page.getByRole("button", { name: /Dolo 650/ }).click();
  await expect(result(page).getByText("Fever and pain")).toBeInViewport();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(nameBox(page)).toHaveValue("dolo");
});

test("answers what it is for before anything else, except that it has expired", async ({ page }) => {
  await page.route("**/api/scan", (route) => route.fulfill({ json: { name: "X", matches: [zerodol], expiry: "2020-01" } }));
  await mockMedicine(page, { medicine: zerodol, facts: [facts({ reviewed: false })], unknown: ["aceclofenac"], foodTiming: "ask" });
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: /Zerodol-SP/ }).click();
  await expect(result(page).getByText("Fever and pain")).toBeVisible();
  const words = await result(page).innerText();
  const order = ["Expired 01/2020", "What it is for", "Fever and pain", "Ask your pharmacist about this ingredient", "No pharmacist has checked", "Common side effects"];
  const places = order.map((text) => words.indexOf(text));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

test("shows an example without a scan, then offers a real one", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (request) => /api\/(scan|search|medicine)/.test(request.url()) && calls.push(request.url()));
  await page.goto("/");
  const example = page.getByRole("dialog", { name: "Paracetamol 650 mg Tablet" });
  await expect(async () => {
    if (!(await example.isVisible())) await page.getByRole("button", { name: "See an example" }).click({ timeout: 2000 });
    await expect(example).toBeVisible({ timeout: 2000 });
  }).toPass();
  await expect(example.getByText("An example of what you see after a scan.")).toBeVisible();
  await expect(example.getByText("Fever", { exact: true })).toBeVisible();
  await expect(example.getByText("No pharmacist has checked these details")).toBeVisible();
  await expect(example.getByRole("button", { name: "Save to my box" })).toHaveCount(0);
  expect(calls).toEqual([]);
  await example.getByRole("button", { name: "Try it with your medicine" }).click();
  await expect(page.getByRole("dialog", { name: "Scan your medicine" })).toBeVisible();
  await expect(example).toHaveCount(0);
});

test("shows no needless warnings for a simple, checked medicine", async ({ page }) => {
  await mockScan(page, [dolo]);
  await mockMedicine(page, { medicine: dolo, facts: [facts()], unknown: [], foodTiming: "either" });
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: /Dolo 650/ }).click();
  await expect(result(page).getByText("Usually taken before or after food")).toBeVisible();
  await expect(page.getByText("may contain more ingredients")).toHaveCount(0);
  await expect(page.getByText("Do not reuse leftovers")).toHaveCount(0);
  await expect(page.getByText("No pharmacist has checked these details")).toHaveCount(0);
});

test("says so when a pharmacist has not checked the details", async ({ page }) => {
  await mockScan(page, [dolo]);
  await mockMedicine(page, {
    medicine: dolo,
    facts: [facts({ reviewed: false })],
    unknown: [],
    foodTiming: "ask",
  });
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: /Dolo 650/ }).click();
  await expect(page.getByText("No pharmacist has checked these details")).toBeVisible();
});

test("explains a cream without food advice", async ({ page }) => {
  const cream = match(4, "Cosvate-Gm Cream", [{ name: "clobetasol", strength: "0.05%w/w" }]);
  await mockScan(page, [cream]);
  const row = facts({ name: "clobetasol", uses: ["Itchy, swollen skin"], form: "skin" });
  await mockMedicine(page, { medicine: cream, form: "skin", facts: [row], unknown: [], foodTiming: "ask" });
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: /Cosvate-Gm/ }).click();
  await expect(result(page).getByText("This goes on the skin. Do not swallow it")).toBeVisible();
  await expect(result(page).getByText("Itchy, swollen skin")).toBeVisible();
  await expect(result(page).getByText(/before or after food/)).toHaveCount(0);
});

test("gives no food advice for something not taken by mouth", async ({ page }) => {
  const gel = match(3, "Paingo Eye Drops", [{ name: "diclofenac", strength: "1%w/w" }]);
  await mockScan(page, [gel]);
  await mockMedicine(page, { medicine: gel, form: "other", facts: [], unknown: ["diclofenac"], foodTiming: "ask" });
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: /Paingo Eye Drops/ }).click();
  await expect(result(page).getByText("We cannot explain this kind of medicine yet")).toBeVisible();
  await expect(result(page).getByText(/before or after food/)).toHaveCount(0);
});

test("passes on every salt read from the strip", async ({ page }) => {
  await mockScan(page, [{ ...zerodol, salts: [...zerodol.salts, { name: "serratiopeptidase", strength: "15mg" }] }]);
  await mockMedicine(page, { medicine: zerodol, facts: [], unknown: [], foodTiming: "ask" });
  await openScan(page);
  await photo(page).setInputFiles(small);
  const request = page.waitForRequest("**/api/medicine/**");
  await page.getByRole("button", { name: /Zerodol-SP/ }).click();
  expect(new URL((await request).url()).searchParams.getAll("salt")).toEqual([
    "aceclofenac",
    "paracetamol",
    "serratiopeptidase",
  ]);
});

test("shows the name read from the strip, so a lookalike stands out", async ({ page }) => {
  await mockScan(page, [zerodol]);
  await page.route("**/api/search?q=dolo", (route) => route.fulfill({ json: { matches: [dolo] } }));
  await openScan(page);
  await photo(page).setInputFiles(small);
  await expect(result(page).getByText("Your medicine says: ZERODOL-SP")).toBeVisible();

  // A typed name was not read from a strip.
  await page.getByRole("button", { name: "Back" }).click();
  await nameBox(page).fill("dolo");
  await nameBox(page).press("Enter");
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();
  await expect(page.getByText("Your medicine says")).toHaveCount(0);
});

test("stops at None of these, with a way back", async ({ page }) => {
  await mockScan(page, [zerodol]);
  await openScan(page);
  await photo(page).setInputFiles(small);
  await page.getByRole("button", { name: "None of these" }).click();
  await expect(result(page).getByText("Not sure. Please ask a pharmacist.")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: /Zerodol-SP/ })).toBeVisible();
  await page.getByRole("button", { name: "None of these" }).click();
  await page.getByRole("button", { name: "Try another name or photo" }).click();
  await expect(nameBox(page)).toBeVisible();
});

test("offers typing when photo reading is full", async ({ page }) => {
  await mockScan(page, [], 429, "Photo reading is full for today. Type the name instead.");
  await page.route("**/api/search?q=dolo", (route) => route.fulfill({ json: { matches: [dolo] } }));
  await openScan(page);
  await photo(page).setInputFiles(small);
  await expect(page.getByText("Photo reading is full for today. Type the name instead.")).toBeVisible();
  await expect(nameBox(page)).toBeInViewport();
  await nameBox(page).fill("dolo");
  await nameBox(page).press("Enter");
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();
});

test("handles no match, an unreadable file and a lost connection", async ({ page }) => {
  await mockScan(page, []);
  await openScan(page);
  await photo(page).setInputFiles(small);
  await expect(page.getByText("Not found. Please ask a pharmacist.")).toBeVisible();

  await photo(page).setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no") });
  await expect(page.getByText("Not clear. Try again in better light.")).toBeVisible();

  await page.route("**/api/scan", (route) => route.abort());
  await photo(page).setInputFiles(small);
  await expect(page.getByText("Something went wrong. Try again.")).toBeVisible();
});

test("is accessible, with big enough text and buttons", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockScan(page, [zerodol]);
  await mockMedicine(page, {
    medicine: zerodol,
    facts: [facts({ reviewed: false, prescriptionOnly: true })],
    unknown: ["aceclofenac"],
    foodTiming: "ask",
  });
  await page.goto("/");
  const check = async () => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const tooSmall = await page.evaluate(() => {
      const shown = [...document.querySelectorAll<HTMLElement>("main *, nav *, dialog *")].filter(
        (el) => el.offsetParent && !el.closest("[aria-hidden]"),
      );
      const text = shown.filter(
        (el) =>
          [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) &&
          parseFloat(getComputedStyle(el).fontSize) < 16,
      );
      const buttons = shown.filter((el) => el.matches("button, .btn, input[type=search]") && el.offsetHeight < 44);
      return [...text, ...buttons].map((el) => el.outerHTML.slice(0, 120));
    });
    expect(tooSmall).toEqual([]);
  };
  await check();
  await openScan(page);
  await check();
  await photo(page).setInputFiles(small);
  await expect(page.getByRole("button", { name: "None of these" })).toBeVisible();
  await check();
  await page.getByRole("button", { name: /Zerodol-SP/ }).click();
  await expect(result(page).getByText("Your doctor's advice comes first.")).toBeVisible();
  await check();
});

test("scans in a pop-up, and gives the page back when it closes", async ({ page }) => {
  await mockScan(page, [dolo]);
  await openScan(page);
  expect(await page.evaluate(() => scrollY)).toBe(0); // the page did not move
  await photo(page).setInputFiles(small);
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();
  // A stray tap beside it must not throw away a scan. There are only a few a day.
  await page.mouse.click(3, 3);
  await expect(page.getByRole("button", { name: /Dolo 650/ })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("button", { name: "Try a scan" })).toBeFocused();
});

test("plays the three steps as the page scrolls", async ({ page }) => {
  await page.goto("/");
  const story = page.locator("#how");
  const camera = story.locator(".cam");
  for (const [step, title] of ["Photograph the medicine", "Confirm the name", "Read what it is for"].entries()) {
    await story.getByRole("heading", { name: title }).evaluate((el) => {
      scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 0.45, behavior: "instant" });
    });
    await expect(camera).toHaveAttribute("data-s", String(step));
    await expect(camera).toBeInViewport({ ratio: 0.9 }); // it stays in view while the words move
  }
});

test("scrolls down to how it works, without a pop-up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See how it works" }).click();
  await expect(page.getByRole("heading", { name: "Three steps, and you check the middle one" })).toBeInViewport();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The top bar's link works from the box page too. It only shows on wide screens.
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/box");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("heading", { name: "Three steps, and you check the middle one" })).toBeInViewport();
});

test("opens the home page at its top from the logo", async ({ page }) => {
  // From the top of the box page it once glided down to the footer.
  for (const [path, start] of [["/box", 0], ["/privacy", 0], ["/", 900]] as const) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Sign in", exact: true }).or(page.getByRole("button", { name: "Try a scan" })).first()).toBeVisible();
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), start);
    await page.getByRole("link", { name: "MedDrawer", exact: true }).click();
    await expect(page.getByRole("heading", { name: "What is this medicine for?" })).toBeVisible();
    await page.waitForTimeout(1000); // a glide needs a moment to show
    expect(await page.evaluate(() => scrollY), `from ${path}`).toBe(0);
  }
});

test("stops all motion when the visitor asks for less", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const moving = () =>
    page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".pill, .lens")].map((el) => el.style.transform));
  // The page puts the lens in its place once, as it starts. That is not motion.
  await expect(page.locator(".lens")).toHaveAttribute("style", /translate/);
  const before = await moving();
  expect(before.length).toBeGreaterThan(1);
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(400);
  expect(await moving()).toEqual(before);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("keeps the top bar readable", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Main" });
  // The build once dropped this rule, and page text showed through the bar.
  expect.soft(await bar.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
  await expect(page.getByText("No pharmacist has checked it")).toBeVisible();
});

test("shows the logo, and links to its maker at the bottom", async ({ page }) => {
  for (const path of ["/", "/box"]) {
    await page.goto(path);
    const logo = page.getByRole("link", { name: "MedDrawer" }).first().locator("img");
    expect(await logo.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByText("This is not medical advice.")).toBeVisible();
    await expect(footer.getByRole("link", { name: "Ayus's GitHub profile" })).toHaveAttribute("href", "https://github.com/ayusdass");
    await expect(footer.getByRole("link", { name: "Ayus's Instagram profile" })).toHaveAttribute("href", "https://www.instagram.com/ayusdass");
    await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    expect(await footer.getByRole("link").evaluateAll((links) => links.filter((el) => el.getBoundingClientRect().height < 44).length)).toBe(0);
  }
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
});

test("can be installed on a phone, and says which cookies it uses", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: "MedDrawer", display: "standalone", start_url: "/" });
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
  for (const { src } of manifest.icons) expect((await request.get(src)).headers()["content-type"]).toBe("image/png");
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Cookies" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "MedDrawer" })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
});
