const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

async function openProject(page, project) {
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "page-setup.openpublisher",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect(page.locator("#document-name")).toHaveValue(project.name);
}

async function chooseSetup(page, size, orientation) {
  await page.getByRole("button", { name: /Page setup/ }).click();
  await page.locator("#paper-size").selectOption(size);
  await page.locator("#paper-orientation").selectOption(orientation);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
}

for (const [size, orientation, width, height] of [
  ["letter", "portrait", 612, 792],
  ["letter", "landscape", 792, 612],
  ["a4", "portrait", 210 * 72 / 25.4, 297 * 72 / 25.4],
  ["a4", "landscape", 297 * 72 / 25.4, 210 * 72 / 25.4]
]) {
  test(`${size} ${orientation} renders and prints two correctly sized pages`, async ({ page }) => {
    await page.goto("/");
    const text = html => ({ type: "text", x: 50, y: 50, w: 200, h: 50, html, font: "Georgia", size: 20, color: "#354b3c", align: "left" });
    await openProject(page, { version: 1, name: "Page sizes", pages: [{ elements: [text("First page")] }, { elements: [text("Second page")] }] });
    await chooseSetup(page, size, orientation);
    await expect(page.locator("#page-setup-label")).toContainText(orientation);
    const canvas = await page.locator("#page").evaluate(element => ({
      width: parseFloat(getComputedStyle(element).width),
      height: parseFloat(getComputedStyle(element).height)
    }));
    expect(canvas.width).toBeCloseTo(width * 96 / 72, 1);
    expect(canvas.height).toBeCloseTo(height * 96 / 72, 1);
    await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
    await page.getByRole("button", { name: "Print / PDF" }).click();
    expect(await page.evaluate(() => window.printCalled)).toBe(true);
    await expect(page.locator("#print-pages .print-page")).toHaveCount(2);
    await expect(page.locator("#print-pages .print-page").nth(0)).toContainText("First page");
    await expect(page.locator("#print-pages .print-page").nth(1)).toContainText("Second page");
    const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    expect(pdf.getPageCount()).toBe(2);
    for (const pdfPage of pdf.getPages()) {
      expect(pdfPage.getWidth()).toBeCloseTo(width, 0);
      expect(pdfPage.getHeight()).toBeCloseTo(height, 0);
    }
  });
}

test("objects can be positioned beyond the old Letter width on a landscape page", async ({ page }) => {
  await page.goto("/");
  await openProject(page, { version: 1, name: "Wide page", pages: [{ elements: [] }] });
  await chooseSetup(page, "a4", "landscape");
  await page.locator("#add-shape").click();
  const shape = page.locator("#page .element.selected");
  const bounds = await shape.boundingBox();
  const pageBounds = await page.locator("#page").boundingBox();
  await page.mouse.move(bounds.x + 20, bounds.y + 20);
  await page.mouse.down();
  await page.mouse.move(pageBounds.x + pageBounds.width - 10, bounds.y + 20, { steps: 4 });
  await page.mouse.up();
  const left = await shape.evaluate(element => parseFloat(element.style.left));
  expect(left).toBeGreaterThan(816);
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page-setup-label")).toHaveText("A4 · landscape");
  expect(await page.locator("#page .element").evaluate(element => parseFloat(element.style.left))).toBeCloseTo(left, 1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pageSetup).toEqual({ size: "a4", orientation: "landscape" });
  page.once("dialog", dialog => dialog.accept());
  await chooseSetup(page, "letter", "landscape");
  await openProject(page, saved);
  await expect(page.locator("#page-setup-label")).toHaveText("A4 · landscape");
  expect(await page.locator("#page .element").evaluate(element => parseFloat(element.style.left))).toBeCloseTo(left, 1);
});

test("legacy files default to Letter and page setup persists, warns and is undoable without losing content", async ({ page }) => {
  await page.goto("/");
  const shape = { type: "shape", x: 900, y: 100, w: 100, h: 100, color: "#dce9dc" };
  await openProject(page, { version: 1, name: "Keep my content", pages: [{ elements: [shape] }, { elements: [] }] });
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · portrait");
  await chooseSetup(page, "letter", "landscape");
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · landscape");
  await page.getByRole("button", { name: /Page setup/ }).click();
  await page.locator("#paper-orientation").selectOption("portrait");
  await expect(page.locator("#page-setup-warning")).toContainText("1 object");
  page.once("dialog", dialog => dialog.dismiss());
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator("#page-setup-dialog")).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · portrait");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · landscape");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · portrait");
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pageSetup).toEqual({ size: "letter", orientation: "portrait" });
  expect(saved.pages[0].elements[0]).toMatchObject(shape);
  await openProject(page, saved);
  expect(await page.locator("#page .element").evaluate(element => parseFloat(element.style.left))).toBe(900);
});
