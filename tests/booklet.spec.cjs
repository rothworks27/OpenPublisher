const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

function project(count, overflow = false) {
  return {
    version: 1, name: "Booklet test",
    pages: Array.from({ length: count }, (_, index) => ({ elements: [{
      type: "text", x: 60, y: 80, w: 200, h: 60,
      html: overflow && index === 0 ? "A long line of text ".repeat(30) : `Page ${index + 1}`,
      font: "Georgia", size: 20, color: "#354b3c", align: "left"
    }] }))
  };
}

async function openProject(page, publication) {
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "booklet.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(publication))
  });
  await expect(page.locator("#document-name")).toHaveValue(publication.name);
}

for (const [count, paper, expected] of [
  [4, "letter", [["4", "1"], ["2", "3"]]],
  [5, "a4", [[null, "1"], ["2", null], [null, "3"], ["4", "5"]]]
]) {
  test(`${count} pages produce correctly ordered ${paper} booklet sides`, async ({ page }) => {
    await page.goto("/");
    const publication = project(count);
    await openProject(page, publication);
    await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
    await page.getByRole("button", { name: "Booklet", exact: true }).click();
    await page.locator("#booklet-paper").selectOption(paper);
    const sides = page.locator(".booklet-side");
    await expect(sides).toHaveCount(expected.length);
    for (let i = 0; i < expected.length; i++) {
      await expect(sides.nth(i).locator(".booklet-preview-slot-label")).toHaveText(expected[i].map(value => value ? `Page ${value}` : "Blank"));
    }
    await page.getByRole("button", { name: "Print booklet / PDF" }).click();
    expect(await page.evaluate(() => window.printCalled)).toBe(true);
    const printSides = page.locator("#print-pages .print-page");
    await expect(printSides).toHaveCount(expected.length);
    for (let i = 0; i < expected.length; i++) {
      const slots = printSides.nth(i).locator(".booklet-slot");
      expect(await slots.evaluateAll(nodes => nodes.map(node => node.dataset.page || null))).toEqual(expected[i]);
      for (let j = 0; j < 2; j++) {
        if (expected[i][j]) await expect(slots.nth(j)).toContainText(`Page ${expected[i][j]}`);
        else await expect(slots.nth(j)).toBeEmpty();
      }
    }
    await page.emulateMedia({ media: "print" });
    const layout = await printSides.first().locator(".booklet-slot").evaluateAll(slots => slots.map(slot => {
      const bounds = slot.getBoundingClientRect();
      const text = slot.querySelector(".element-text");
      const textBounds = text && text.getBoundingClientRect();
      return { x: bounds.x, width: bounds.width, textX: textBounds && textBounds.x, textRight: textBounds && textBounds.right };
    }));
    expect(layout[1].x).toBeGreaterThan(layout[0].x);
    for (const slot of layout) {
      if (slot.textX !== null) {
        expect(slot.textX).toBeGreaterThanOrEqual(slot.x);
        expect(slot.textRight).toBeLessThanOrEqual(slot.x + slot.width + 0.1);
      }
    }
    const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    expect(pdf.getPageCount()).toBe(expected.length);
    const width = paper === "letter" ? 792 : 297 * 72 / 25.4;
    const height = paper === "letter" ? 612 : 210 * 72 / 25.4;
    for (const pdfPage of pdf.getPages()) {
      expect(pdfPage.getWidth()).toBeCloseTo(width, 0);
      expect(pdfPage.getHeight()).toBeCloseTo(height, 0);
    }
    await page.emulateMedia({ media: null });
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save project backup", exact: true }).click();
    const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
    expect(saved.pages.map(page => page.elements[0].html)).toEqual(publication.pages.map(page => page.elements[0].html));

    await page.getByRole("button", { name: "Print / PDF", exact: true }).click();
    const regularPdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    expect(regularPdf.getPageCount()).toBe(count);
    expect(regularPdf.getPage(0).getWidth()).toBeCloseTo(612, 0);
    expect(regularPdf.getPage(0).getHeight()).toBeCloseTo(792, 0);
  });
}

test("booklet printing still warns about overflowing text", async ({ page }) => {
  await page.goto("/");
  await openProject(page, project(4, true));
  await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Booklet", exact: true }).click();
  await page.getByRole("button", { name: "Print booklet / PDF" }).click();
  await expect(page.getByRole("dialog", { name: "Some text doesn't fit" })).toBeVisible();
  expect(await page.evaluate(() => Boolean(window.printCalled))).toBe(false);
  await page.getByRole("button", { name: "Print anyway" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  await expect(page.locator("#print-pages .print-page")).toHaveCount(2);
  expect(await page.locator("#print-pages .print-page").first().locator(".booklet-slot").evaluateAll(nodes => nodes.map(node => node.dataset.page))).toEqual(["4", "1"]);
});

test("booklet and regular print controls remain accessible in the narrow layout", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 900 });
  await page.goto("/");
  for (const selector of ["#show-booklet", "#print-project"]) {
    const bounds = await page.locator(selector).boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(720);
  }
});

test("dialog cancel buttons do not overlap the primary action", async ({ page }) => {
  await page.goto("/");
  for (const [trigger, dialogName, actionName] of [
    ["#show-booklet", "Booklet preview", "Print booklet / PDF"],
    ["#show-page-setup", "Page setup", "Apply"]
  ]) {
    await page.locator(trigger).click();
    const dialog = page.getByRole("dialog", { name: dialogName });
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    const cancelBounds = await cancel.boundingBox();
    const actionBounds = await dialog.getByRole("button", { name: actionName }).boundingBox();
    expect(cancelBounds.width).toBeGreaterThan(50);
    expect(cancelBounds.x + cancelBounds.width).toBeLessThanOrEqual(actionBounds.x);
    await cancel.click();
    await expect(dialog).not.toBeVisible();
  }
});
