const { test, expect } = require("@playwright/test");

for (const width of [720, 801, 1000, 1440]) {
  test(`formatting controls and page labels remain usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.locator("#layer-list button").first().click();

    const toolbar = page.locator(".toolbar");
    const bounds = await toolbar.boundingBox();
    const controls = toolbar.locator("button:visible, select:visible, input:visible");
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(bounds.x);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    }

    const label = page.locator(".page-item-details").first();
    expect(await label.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    const pageTitle = label.locator("strong");
    expect(await pageTitle.evaluate(node => node.getClientRects().length)).toBe(1);
    expect(await pageTitle.evaluate(node => node.getBoundingClientRect().height)).toBeLessThan(20);

    await page.locator("#font-size").focus();
    for (let i = 0; i < 12 && !(await page.getByRole("button", { name: "Align right" }).evaluate(node => node === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(page.getByRole("button", { name: "Align right" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#page .element.selected .element-text")).toHaveCSS("text-align", "right");
    await page.getByRole("button", { name: "Bold", exact: true }).click();
    await expect(page.locator("#page .element.selected .element-text b")).toBeVisible();
  });
}
