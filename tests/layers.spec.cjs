const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

const shape = (color) => ({ type: "shape", x: 100, y: 120, w: 200, h: 150, color });
const text = { type: "text", x: 100, y: 120, w: 200, h: 150, html: "Hidden words", font: "Georgia", size: 20, color: "#354b3c", align: "left" };

async function openProject(page, project) {
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "layers.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect(page.locator("#document-name")).toHaveValue(project.name);
}

async function pageOrder(page, selector) {
  return page.locator(`${selector} > .element`).evaluateAll(elements => elements.map(element =>
    element.querySelector(".element-text")?.textContent || element.style.backgroundColor
  ));
}

test("overlapping objects can be selected, reordered, undone and restored", async ({ page }) => {
  await page.goto("/");
  await openProject(page, { version: 1, name: "Layer test", pages: [{ elements: [text, shape("#ff0000"), shape("#0000ff")] }] });
  const list = page.locator("#layer-list");
  await expect(list.locator("button").first()).toHaveText("3. Shape");
  await list.getByRole("button", { name: /Text: Hidden words/ }).click();
  await expect(page.locator("#page .selected .element-text")).toHaveText("Hidden words");
  await expect(page.getByRole("button", { name: "To back" })).toBeDisabled();
  await page.getByRole("button", { name: "Forward", exact: true }).click();
  expect(await pageOrder(page, "#page")).toEqual(["rgb(255, 0, 0)", "Hidden words", "rgb(0, 0, 255)"]);
  await page.getByRole("button", { name: "To front" }).click();
  expect(await pageOrder(page, "#page")).toEqual(["rgb(255, 0, 0)", "rgb(0, 0, 255)", "Hidden words"]);
  const hit = await page.locator("#page .selected").evaluate(element => {
    const box = element.getBoundingClientRect();
    return document.elementFromPoint(box.left + 20, box.top + 20).closest(".element") === element;
  });
  expect(hit).toBe(true);
  await page.getByRole("button", { name: "Backward", exact: true }).click();
  expect(await pageOrder(page, "#page")).toEqual(["rgb(255, 0, 0)", "Hidden words", "rgb(0, 0, 255)"]);
  await page.getByRole("button", { name: "To back" }).click();
  expect(await pageOrder(page, "#page")).toEqual(["Hidden words", "rgb(255, 0, 0)", "rgb(0, 0, 255)"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await pageOrder(page, "#page")).toEqual(["rgb(255, 0, 0)", "Hidden words", "rgb(0, 0, 255)"]);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await pageOrder(page, "#page")).toEqual(["Hidden words", "rgb(255, 0, 0)", "rgb(0, 0, 255)"]);

  await list.getByRole("button", { name: /Text: Hidden words/ }).click();
  await page.getByRole("button", { name: "To front" }).click();
  const expected = ["rgb(255, 0, 0)", "rgb(0, 0, 255)", "Hidden words"];
  expect(await pageOrder(page, ".thumbnail-content")).toEqual(expected);
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  expect(await pageOrder(page, "#page")).toEqual(expected);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pages[0].elements.map(item => item.type)).toEqual(["shape", "shape", "text"]);
  await openProject(page, saved);
  expect(await pageOrder(page, "#page")).toEqual(expected);
  await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  expect(await pageOrder(page, ".print-page")).toEqual(expected);
  const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  expect(pdf.getPageCount()).toBe(1);
});

test("a covered text box can be edited without changing its layer order", async ({ page }) => {
  await page.goto("/");
  await openProject(page, { version: 1, name: "Covered text", pages: [{ elements: [text, shape("#0000ff")] }] });
  await page.locator("#layer-list").getByRole("button", { name: /Text: Hidden words/ }).click();
  await page.getByRole("button", { name: "Edit text", exact: true }).click();
  const editor = page.locator("#page .editing [contenteditable=true]");
  await expect(editor).toBeFocused();
  expect(await editor.evaluate(element => {
    const box = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(box.left + 20, box.top + 20));
  })).toBe(true);
  await editor.fill("Updated words");
  await page.locator("#layer-list").getByRole("button", { name: /Shape/ }).click();
  expect(await pageOrder(page, "#page")).toEqual(["Updated words", "rgb(0, 0, 255)"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await pageOrder(page, "#page")).toEqual(["Hidden words", "rgb(0, 0, 255)"]);
});

test("the object list keeps readable rows and scrolls when a page has many objects", async ({ page }) => {
  await page.goto("/");
  await openProject(page, { version: 1, name: "Many objects", pages: [{ elements: Array.from({ length: 12 }, () => shape("#0000ff")) }] });
  const list = page.locator("#layer-list");
  await expect(list.locator(".layer-item")).toHaveCount(12);
  const dimensions = await list.evaluate(element => ({
    height: element.clientHeight,
    scrollHeight: element.scrollHeight,
    rows: [...element.querySelectorAll(".layer-item")].map(row => row.getBoundingClientRect().height)
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.height);
  for (const height of dimensions.rows) expect(height).toBeGreaterThanOrEqual(24);
});
