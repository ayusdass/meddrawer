import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openScan } from "./open";

const month = (offset: number) => {
  const day = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`;
};
const medicine = (id: number, brand: string, salts: string[]) => ({
  id, brand, manufacturer: "Test Ltd", maybeIncomplete: false, salts: salts.map((name) => ({ name, strength: "650mg" })),
});
const dolo = medicine(2, "Dolo 650 Tablet", ["paracetamol"]);
const entry = (id: string, item: object, expiry: string | null, uses: string[], hasPhoto = false) =>
  ({ id, expiry, hasPhoto, uses, medicine: item });
const user = { name: "Asha", email: "asha@example.test", avatar: 3 };

/** A tiny stand-in server that remembers what was saved. */
async function server(page: Page, start: { user?: typeof user | null; signIn?: boolean; box?: object[]; scans?: object[] } = {}) {
  const state = { signIn: true, user, box: [] as object[], scans: [] as object[], ...start };
  const calls: string[] = [];
  const strip = await page.context().newPage();
  await strip.setContent('<div style="width:300px;height:120px;background:#c9a227"></div>');
  const jpeg = await strip.locator("div").screenshot({ type: "jpeg" });
  await strip.close();
  await page.route("**/api/account", (route) => {
    if (route.request().method() === "DELETE") {
      calls.push("delete everything");
      Object.assign(state, { user: null, box: [], scans: [] });
      return route.fulfill({ json: {} });
    }
    return route.fulfill({ json: state });
  });
  await page.route("**/api/account/sign-out", (route) => {
    Object.assign(state, { user: null, box: [], scans: [] });
    return route.fulfill({ json: {} });
  });
  await page.route("**/api/box", (route) => {
    const body = route.request().postDataBuffer()!.toString("latin1");
    const expiry = body.match(/name="expiry"\r\n\r\n(\S*)/)?.[1] || null;
    const hasPhoto = body.includes('name="photo"');
    calls.push(`save ${expiry} ${hasPhoto ? "with" : "without"} photo`);
    state.box = [entry("new", dolo, expiry, ["Fever"], hasPhoto), ...state.box];
    return route.fulfill({ json: { id: "new" } });
  });
  await page.route("**/api/box/*", (route) => {
    calls.push(`${route.request().method()} ${route.request().url().split("/").pop()}`);
    state.box = state.box.filter((item) => !route.request().url().endsWith((item as { id: string }).id));
    return route.fulfill({ json: {} });
  });
  await page.route("**/api/{box,scans}/*/photo*", (route) => {
    if (route.request().method() !== "PUT") return route.fulfill({ contentType: "image/jpeg", body: jpeg });
    calls.push("new photo");
    state.box = state.box.map((item) => ({ ...item, hasPhoto: true }));
    return route.fulfill({ json: {} });
  });
  await page.route("**/api/scans", (route) => {
    calls.push(route.request().postDataBuffer()!.toString("latin1").includes('name="photo"') ? "scan with photo" : "scan");
    state.scans = [{ id: "s1", brand: dolo.brand, expiry: month(9), hasPhoto: true, at: new Date().toISOString() }];
    return route.fulfill({ json: { id: "s1" } });
  });
  await page.route("**/api/scan", (route) =>
    route.fulfill({ json: { name: "Dolo 650", matches: [dolo], expiry: month(9) } }));
  await page.route("**/api/search**", (route) => route.fulfill({ json: { matches: [dolo] } }));
  await page.route("**/api/medicine/**", (route) =>
    route.fulfill({ json: { form: "mouth", medicine: dolo, facts: [], unknown: ["paracetamol"], foodTiming: "ask" } }));
  return { state, calls, jpeg };
}
const box = (page: Page) => page.locator("#box");
const result = (page: Page) => page.getByRole("region", { name: "Result" });
const scanDolo = async (page: Page, buffer: Buffer) => {
  await openScan(page);
  await page.getByLabel("Photograph your medicine").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer });
  await page.getByRole("button", { name: /Dolo 650/ }).click();
};

test("hides sign-in and the box when sign-in is not set up", async ({ page }) => {
  await server(page, { signIn: false, user: null });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Try a scan" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /my box/i })).toHaveCount(0);
  await page.goto("/box");
  await expect(page.getByText("The medicine box is not open yet.")).toBeVisible();
});

test("scans, saves to the box with the photo, and keeps the past scan", async ({ page }) => {
  const { calls, jpeg } = await server(page);
  await scanDolo(page, jpeg);
  await expect(result(page).getByRole("button", { name: "Save to my box" })).toBeInViewport({ ratio: 1 }); // without scrolling
  await result(page).getByRole("button", { name: "Save to my box" }).click();
  await expect(result(page).getByRole("button", { name: "Saved in your box" })).toBeDisabled();
  await result(page).getByRole("link", { name: "Open my box" }).click();
  await expect(page).toHaveURL(/\/box$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(box(page).getByRole("heading", { name: "Dolo 650 Tablet" })).toBeVisible();
  await expect(box(page).getByRole("img", { name: "Your photo of Dolo 650 Tablet" })).toBeVisible();
  expect(calls).toEqual(["scan with photo", `save ${month(9)} with photo`]);

  await expect(page.getByRole("button", { name: "Your account" }).locator("svg")).toBeVisible();
  await page.getByRole("button", { name: "Your account" }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByText("Dolo 650 Tablet")).toBeVisible();
  await expect(panel.getByText("asha@example.test")).toBeVisible();
});

test("asks for the expiry month when the strip did not show it", async ({ page }) => {
  const { calls } = await server(page);
  await openScan(page);
  await page.getByLabel("Medicine name").fill("dolo");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /Dolo 650/ }).click();
  await result(page).getByRole("button", { name: "Save to my box" }).click();
  await expect(result(page).getByRole("button", { name: "Save without a date" })).toBeEnabled();
  expect(calls).toEqual([]); // it asks first
  await result(page).getByLabel("Expiry month").selectOption("08");
  await expect(result(page).getByRole("button", { name: "Save to my box" })).toBeDisabled();
  await result(page).getByLabel("Expiry year").selectOption("2028");
  await result(page).getByRole("button", { name: "Save to my box" }).click();
  await expect(result(page).getByRole("button", { name: "Saved in your box" })).toBeVisible();
  expect(calls).toEqual(["save 2028-08 without photo"]);
});

test("saves what a visitor chose before signing in, once they come back", async ({ page }) => {
  const { state, calls, jpeg } = await server(page, { user: null });
  await page.route("**/auth/sign-in", (route) => {
    state.user = user;
    return route.fulfill({ status: 303, headers: { location: "/box" } });
  });
  await scanDolo(page, jpeg);
  await result(page).getByRole("button", { name: "Save to my box" }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Sign in to keep your box" })).toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole("dialog").getByRole("link", { name: "Continue with Google" }).click();
  await expect(box(page).getByRole("heading", { name: "Dolo 650 Tablet" })).toBeVisible();
  expect(calls).toEqual([`save ${month(9)} with photo`]);
  await page.reload();
  await expect(box(page).getByRole("heading", { name: "Dolo 650 Tablet" })).toBeVisible();
  expect(calls).toHaveLength(1); // not saved again
});

test("keeps the box on its own page, one press from the home page", async ({ page }) => {
  await server(page, { box: [entry("a", dolo, month(9), ["Fever"])] });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open my box" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dolo 650 Tablet" })).toHaveCount(0);
  await page.getByRole("link", { name: "Open my box" }).click();
  await expect(page).toHaveURL(/\/box$/);
  await expect(page.getByRole("heading", { name: "My medicine box", level: 1 })).toBeVisible();
  await expect(box(page).getByRole("heading", { name: "Dolo 650 Tablet" })).toBeVisible();
  await page.getByRole("link", { name: "MedDrawer" }).click();
  await expect(page.getByRole("heading", { name: "What is this medicine for?" })).toBeVisible();
});

test("shows an open drawer in every state, with a way to fill it", async ({ page }) => {
  const { state } = await server(page, { user: null });
  await page.goto("/box");
  await expect(box(page).getByRole("button", { name: "Sign in to start your box" })).toBeVisible();

  state.user = user;
  await page.reload();
  await expect(box(page).getByText("Your drawer is empty")).toBeVisible();
  await box(page).getByRole("button", { name: "Add a medicine" }).click();
  await expect(page.getByRole("dialog", { name: "Scan your medicine" })).toBeVisible();

  state.box = full;
  await page.reload();
  const tally = box(page).getByRole("list", { name: "At a glance" });
  await expect(tally.getByRole("listitem")).toHaveText(["4 medicines", "1 near expiry", "1 expired"]);
  await expect(box(page).getByRole("button", { name: "Add a medicine" })).toBeVisible();
  // While searching, only matches belong in the drawer.
  await box(page).getByLabel("Search your box").fill("fever");
  await expect(box(page).getByRole("button", { name: "Add a medicine" })).toHaveCount(0);
});

const full = [
  entry("a", dolo, month(1), ["Fever"], true),
  entry("b", medicine(3, "Pan 40 Tablet", ["pantoprazole"]), month(20), ["Acid reflux"]),
  entry("c", medicine(4, "Calpol 500 Tablet", ["paracetamol"]), month(-2), ["Fever"], true),
  entry("d", medicine(5, "Zerodol-P Tablet", ["aceclofenac", "paracetamol"]), null, ["Pain"]),
];

test("keeps expired medicine apart, warns, and searches without advising", async ({ page }) => {
  await server(page, { box: full });
  await page.goto("/box");
  const expired = box(page).getByRole("region", { name: "Expired. Do not use" });
  await expect(expired.getByRole("heading", { name: "Calpol 500 Tablet" })).toBeVisible();
  await expect(box(page).getByText("Expires soon")).toHaveCount(1);
  await expect(box(page).getByText("No expiry date saved. Check the pack")).toHaveCount(1);
  await expect(box(page).getByText(/contain paracetamol/)).toContainText("Dolo 650 Tablet, Calpol 500 Tablet and Zerodol-P Tablet");

  await box(page).getByLabel("Search your box").fill("fever");
  await expect(box(page).getByText('1 in your box listed for "fever"')).toBeVisible();
  await expect(box(page).getByRole("heading", { name: "Pan 40 Tablet" })).toHaveCount(0);
  await expect(expired.getByRole("heading", { name: "Calpol 500 Tablet" })).toBeVisible();
  await expect(box(page).getByText("It does not choose one for you")).toBeVisible();

  await box(page).getByRole("button", { name: "Show all" }).click();
  await expect(box(page).getByRole("heading", { name: "Pan 40 Tablet" })).toBeVisible();
  await expect(box(page).locator(".nophoto svg, .look svg")).toHaveCount(0); // never a drawing in place of the real thing
});

test("enlarges a photo, adds one, and removes an item only after a second press", async ({ page }) => {
  const { calls, jpeg } = await server(page, { box: full });
  await page.goto("/box");
  await box(page).getByRole("button", { name: "Enlarge your photo of Dolo 650 Tablet" }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

  const pan = box(page).getByRole("listitem").filter({ hasText: "Pan 40 Tablet" });
  await expect(pan.getByText("No photo yet")).toBeVisible();
  await pan.getByLabel("Add a photo of Pan 40 Tablet").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await expect(pan.getByRole("img", { name: "Your photo of Pan 40 Tablet" })).toBeVisible();

  await pan.getByRole("button", { name: "Remove Pan 40 Tablet" }).click();
  expect(calls).toEqual(["new photo"]);
  await pan.getByRole("button", { name: "Remove it? Press again" }).click();
  await expect(box(page).getByRole("heading", { name: "Pan 40 Tablet" })).toHaveCount(0);
  expect(calls).toEqual(["new photo", "DELETE b"]);
});

test("opens a saved medicine to read about it again", async ({ page }) => {
  await server(page, { box: full });
  await page.route("**/api/medicine/3**", (route) => route.fulfill({ json: {
    form: "mouth", medicine: full[1].medicine, unknown: [], foodTiming: "before",
    facts: [{ name: "pantoprazole", uses: ["Acid reflux"], sideEffects: ["Headache"], warnings: ["Ask first."], foodTiming: "before",
      prescriptionOnly: true, sourceUrl: "https://www.medicines.org.uk/emc/files/pil.1.pdf", reviewed: false }],
  } }));
  await page.goto("/box");
  await box(page).getByRole("button", { name: "Read about it: Pan 40 Tablet" }).click();
  const popup = page.getByRole("dialog", { name: "Pan 40 Tablet" });
  await expect(popup.getByText("Usually taken before food")).toBeVisible();
  await expect(popup.getByText("No pharmacist has checked these details")).toBeVisible();
  // It once turned white on white here, and did not stand out.
  await expect(popup.getByText("No pharmacist has checked these details")).not.toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(popup.getByRole("link", { name: "Read the official UK leaflet for pantoprazole" })).toBeVisible();
  await expect(popup.getByRole("button", { name: "Save to my box" })).toHaveCount(0);
  await popup.getByRole("button", { name: "Close" }).click();

  await page.route("**/api/medicine/3**", (route) => route.abort());
  await box(page).getByRole("button", { name: "Read about it: Pan 40 Tablet" }).click();
  await expect(box(page).getByText("Something went wrong. Try again.")).toBeVisible();
});

test("deletes everything only after a second press", async ({ page }) => {
  const { calls } = await server(page, { box: full });
  await page.goto("/box");
  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Delete all my data" }).click();
  expect(calls).toEqual([]);
  await page.getByRole("button", { name: "Delete everything? Press again" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls).toEqual(["delete everything"]);
});

test("says so when Google sign-in failed", async ({ page }) => {
  await server(page, { user: null });
  await page.goto("/?sign-in=failed");
  await expect(page.getByRole("dialog").getByText("Sign-in did not work. Try again.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("is accessible and fits the phone", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await server(page, { box: full, scans: [{ id: "s", brand: "Dolo 650 Tablet", expiry: null, hasPhoto: true, at: new Date().toISOString() }] });
  await page.goto("/box");
  await expect(box(page).getByRole("heading", { name: "Dolo 650 Tablet" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Your account" }).click();
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("#box button, #box .change, dialog button, dialog a")]
      .filter((el) => el.offsetParent && el.offsetHeight < 44).map((el) => el.outerHTML.slice(0, 100)));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
