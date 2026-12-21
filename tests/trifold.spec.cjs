const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

async function startTrifold(page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Start with a template/ }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator('[data-template="trifold"]').click();
  await expect(page.locator("#document-name")).toHaveValue("Sunday trifold program");
}

test("the trifold template creates editable panels, preserves them, and prints two landscape sides without guides", async ({ page }) => {
  await startTrifold(page);
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · landscape");
  await expect(page.locator(".page-item")).toHaveCount(2);
  await expect(page.locator("#trifold-info")).toContainText("fold-in flap | back | front cover");
  await expect(page.locator("#page .trifold-guides span")).toHaveCount(2);
  const positions = await page.locator("#page .trifold-guides span").evaluateAll(nodes => nodes.map(node => parseFloat(getComputedStyle(node).left)));
  expect(positions[0]).toBeCloseTo(348, 0);
  expect(positions[1]).toBeCloseTo(702, 0);
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await expect(page.locator("#page .element-text")).toHaveCount(6);
  await page.locator("#page .element-text").filter({ hasText: "Sunday" }).dblclick();
  await page.locator("#page .editing [contenteditable=true]").fill("Our Sunday service");
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#trifold-info")).toContainText("Inside: left | center | right");
  const insidePositions = await page.locator("#page .trifold-guides span").evaluateAll(nodes => nodes.map(node => parseFloat(getComputedStyle(node).left)));
  expect(insidePositions[0]).toBeCloseTo(354, 0);
  expect(insidePositions[1]).toBeCloseTo(708, 0);
  await expect(page.locator("#page .element-text")).toHaveCount(6);
  await expect(page.locator("#page .overflow-indicator")).toHaveCount(0);
  await page.locator("#page .element-text").filter({ hasText: "order of service here" }).dblclick();
  await page.locator("#page .editing [contenteditable=true]").fill("Welcome and opening prayer");
  await expect(page.locator("#save-status")).toContainText("Saved locally");
  await page.reload();
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · landscape");
  await expect(page.locator("#page .trifold-guides span")).toHaveCount(2);
  await expect(page.locator("#page")).toContainText("Our Sunday service");
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page")).toContainText("Welcome and opening prayer");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pageSetup).toEqual({ size: "letter", orientation: "landscape", trifold: true });
  expect(saved.pages[0].elements.some(item => item.html === "Our Sunday service")).toBe(true);
  expect(saved.pages[1].elements.some(item => item.html === "Welcome and opening prayer")).toBe(true);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await (await downloadPromise).path());
  await expect(page.locator("#page .trifold-guides span")).toHaveCount(2);
  await expect(page.locator("#page")).toContainText("Our Sunday service");
  await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF", exact: true }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  await expect(page.locator("#print-pages .print-page")).toHaveCount(2);
  await expect(page.locator("#print-pages .trifold-guides")).toHaveCount(0);
  await expect(page.locator("#print-pages .print-page").nth(0)).toContainText("Our Sunday service");
  await expect(page.locator("#print-pages .print-page").nth(1)).toContainText("Welcome and opening prayer");
  const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  expect(pdf.getPageCount()).toBe(2);
  for (const pdfPage of pdf.getPages()) {
    expect(pdfPage.getWidth()).toBeCloseTo(792, 0);
    expect(pdfPage.getHeight()).toBeCloseTo(612, 0);
  }
});

test("fold guides can be enabled for an existing document and undone", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#page .trifold-guides")).toHaveCount(0);
  await page.getByRole("button", { name: /Page setup/ }).click();
  await page.getByRole("checkbox", { name: /Show trifold fold guides/ }).check();
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator("#page .trifold-guides span")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page .trifold-guides")).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#page .trifold-guides span")).toHaveCount(2);
});
