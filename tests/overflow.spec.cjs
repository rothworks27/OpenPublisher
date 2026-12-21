const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

test.use({ viewport: { width: 1280, height: 900 } });

function textBox(html, overrides = {}) {
  return {
    type: "text", x: 100, y: 120, w: 200, h: 45, html,
    font: "Georgia", size: 20, color: "#354b3c", align: "left",
    ...overrides
  };
}

async function openProject(page, pages) {
  const project = { version: 1, name: "Overflow test", pages: pages.map(elements => ({ elements })) };
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "test.openpublisher",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect(page.locator("#document-name")).toHaveValue("Overflow test");
}

test("clipped text is flagged, saved intact, and clears when the box is resized", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  await page.locator("#add-text").click();
  const text = `${"A scene begins. ".repeat(14)}The end.`;
  await page.locator("#page .editing [contenteditable=true]").fill(text);
  await expect(page.locator("#page .overflow-indicator")).toBeVisible();
  await expect(page.locator("#page .element.selected")).toHaveAttribute("aria-label", "Text box: some text does not fit");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  expect(saved.pages[0].elements[0].html).toBe(text);
  await page.reload();
  await expect(page.locator("#page .overflow-indicator")).toBeVisible();
  await expect(page.locator("#page .element-text")).toHaveText(text);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  await expect(page.locator("#page .overflow-indicator")).toBeVisible();
  await expect(page.locator("#page .element-text")).toHaveText(text);

  await page.locator("#page .element-text").click({ position: { x: 10, y: 10 } });
  const handle = page.locator("#page .resize-handle");
  const bounds = await handle.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2 + 250, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await expect(page.locator("#page .element-text")).toHaveText(text);
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await expect(page.locator("#page .element-text")).toHaveText(text);

  await page.evaluate(() => { window.printCalled = false; window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  await expect(page.locator("#overflow-dialog")).not.toBeVisible();
  await expect(page.locator("#print-pages .overflow-indicator")).toHaveCount(0);
});

test("printing finds hidden text on every page and lets the user locate it or continue", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [
    [textBox("Fits"), textBox("A long script line. ".repeat(35))],
    [textBox("W", { w: 20, h: 200, size: 120 })]
  ]);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page .overflow-indicator")).toBeVisible();
  await page.evaluate(() => { window.printCalled = false; window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF" }).click();
  const warning = page.getByRole("dialog", { name: "Some text doesn't fit" });
  await expect(warning).toBeVisible();
  await expect(warning.getByRole("button", { name: "Page 1, text box 2" })).toBeVisible();
  await expect(warning.getByRole("button", { name: "Page 2, text box 1" })).toBeVisible();
  expect(await page.evaluate(() => window.printCalled)).toBe(false);
  await warning.getByRole("button", { name: "Back to editing" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(false);

  await page.getByRole("button", { name: "Print / PDF" }).click();
  await warning.getByRole("button", { name: "Page 1, text box 2" }).click();
  await expect(page.locator("#page-position")).toHaveText("Page 1 of 2");
  await expect(page.locator("#page .element.selected .overflow-indicator")).toBeVisible();

  await page.getByRole("button", { name: "Print / PDF" }).click();
  await warning.getByRole("button", { name: "Print anyway" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  await expect(page.locator("#print-pages .print-page")).toHaveCount(2);
  await expect(page.locator("#print-pages .overflow-indicator")).toHaveCount(0);
  const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  expect(pdf.getPageCount()).toBe(2);
});

test("font size changes update the warning without losing text", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[textBox("Hello", { w: 200, h: 45 })]]);
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await page.locator("#page .element-text").click();
  await page.locator("#font-size").fill("50");
  await page.locator("#font-size").press("Tab");
  await expect(page.locator("#page .overflow-indicator")).toBeVisible();
  await page.locator("#font-size").fill("12");
  await page.locator("#font-size").press("Tab");
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await expect(page.locator("#page .element-text")).toHaveText("Hello");
});
