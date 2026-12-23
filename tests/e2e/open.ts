import { expect, type Page } from "@playwright/test";

/** Opens the page, then the scan pop-up. */
export async function openScan(page: Page) {
  await page.goto("/");
  const popup = page.getByRole("dialog", { name: "Scan your medicine" });
  await expect(async () => {
    // A click before the page is ready does nothing, so try again. Once it is open, the button is out of reach.
    if (!(await popup.isVisible())) {
      await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Try a scan" }).click({ timeout: 2000 });
    }
    await expect(popup).toBeVisible({ timeout: 2000 });
  }).toPass();
}
