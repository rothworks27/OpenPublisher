const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=";
const elements = [
  { type: "text", x: 80, y: 80, w: 160, h: 80, html: "First text", font: "Georgia", size: 20, color: "#354b3c", align: "left" },
  { type: "shape", x: 300, y: 80, w: 100, h: 80, color: "#ff0000" },
  { type: "image", x: 480, y: 80, w: 100, h: 80, src: image }
];

async function openProject(page, pages = [elements, [elements[0]]]) {
  await page.goto("/");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "multi.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, name: "Multi test", pages: pages.map(items => ({ elements: items })) }))
  });
  await expect(page.locator("#document-name")).toHaveValue("Multi test");
}

async function geometry(page) {
  return page.locator("#page > .element").evaluateAll(nodes => nodes.map(node => ({
    x: parseFloat(node.style.left), y: parseFloat(node.style.top)
  })));
}

test("mixed selection moves together at zoom, duplicates and deletes atomically, and persists", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openProject(page);
  await page.locator("#zoom-out").click();
  const list = page.locator("#layer-list");
  await list.getByRole("button", { name: /Text: First text/ }).click();
  await list.getByRole("button", { name: /Shape/ }).click({ modifiers: ["Shift"] });
  await list.getByRole("button", { name: /Image/ }).click({ modifiers: ["Shift"] });
  await expect(page.locator("#page > .element.selected")).toHaveCount(3);
  await expect(page.locator("#page .resize-handle")).toHaveCount(0);
  await expect(page.locator("#font-size")).toBeDisabled();
  const before = await geometry(page);
  const shape = page.locator("#page > .element.selected").nth(1);
  const box = await shape.boundingBox();
  await page.mouse.move(box.x + 15, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 55, box.y + 45, { steps: 4 });
  await page.mouse.up();
  const moved = await geometry(page);
  expect(moved[0].x).toBeGreaterThan(before[0].x);
  expect(moved[0].x - before[0].x).toBeCloseTo(moved[1].x - before[1].x, 5);
  expect(moved[0].y - before[0].y).toBeCloseTo(moved[1].y - before[1].y, 5);
  expect(moved[0].x - before[0].x).toBeCloseTo(moved[2].x - before[2].x, 5);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await geometry(page)).toEqual(before);
  await expect(page.locator("#page > .element.selected")).toHaveCount(3);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await geometry(page)).toEqual(moved);

  await page.getByRole("button", { name: "Duplicate selected objects" }).click();
  await expect(page.locator("#page > .element")).toHaveCount(6);
  await expect(page.locator("#page > .element.selected")).toHaveCount(3);
  const copied = await geometry(page);
  expect(copied[3].x - copied[0].x).toBeCloseTo(copied[4].x - copied[1].x, 5);
  await page.getByRole("button", { name: "Delete selected objects" }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(6);
  await expect(page.locator("#page > .element.selected")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(6);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  expect(saved.pages[0].elements.map(item => item.type)).toEqual(["text", "shape", "image", "text", "shape", "image"]);
  expect(saved.pages[0].elements[2].src).toBe(image);
  expect(saved.pages[0].elements[5].src).toBe(image);
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  expect(await geometry(page)).toEqual(copied);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  expect(await geometry(page)).toEqual(copied);
  await page.evaluate(() => { window.print = () => {}; });
  await page.getByRole("button", { name: "Print / PDF", exact: true }).click();
  await expect(page.locator("#print-pages .print-page").first().locator(".element")).toHaveCount(6);
  await expect(page.locator("#print-pages .selected")).toHaveCount(0);
});

test("object list supports keyboard multi-selection, clearing, pages, and text editing", async ({ page }) => {
  await openProject(page, [[elements[0], { ...elements[1], x: 80 }], [elements[2]]]);
  await page.getByRole("button", { name: "Select multiple" }).focus();
  await page.keyboard.press("Enter");
  const list = page.locator("#layer-list");
  await list.getByRole("button", { name: /Text: First text/ }).focus();
  await page.keyboard.press("Enter");
  await list.getByRole("button", { name: /Shape/ }).focus();
  await page.keyboard.press("Space");
  await expect(list.locator('[aria-pressed="true"]')).toHaveCount(2);
  await expect(page.locator("#page > .element.selected")).toHaveCount(2);
  await page.keyboard.press("Control+d");
  await expect(page.locator("#page > .element")).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#page > .element")).toHaveCount(2);
  await expect(page.locator("#page > .element.selected")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#page > .element.selected")).toHaveCount(0);

  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await expect(page.locator("#page > .element.selected")).toHaveCount(2);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page > .element.selected")).toHaveCount(0);
  await page.getByRole("button", { name: "Go to page 1" }).click();
  await expect(page.locator("#page > .element.selected")).toHaveCount(0);

  await page.getByRole("button", { name: "Select multiple" }).click();
  await list.getByRole("button", { name: /Text: First text/ }).click();
  await page.getByRole("button", { name: "Edit text", exact: true }).click();
  const editor = page.locator("#page .editing .element-text");
  await editor.press("Control+a");
  await page.keyboard.type("Edited");
  await expect(editor).toHaveText("Edited");
  await expect(page.locator("#page > .element.selected")).toHaveCount(1);
});

test("canvas modifier selection and page edges preserve spacing", async ({ page }) => {
  const first = { ...elements[1], x: 540 };
  const second = { ...elements[1], x: 700, color: "#0000ff" };
  await openProject(page, [[first, second]]);
  const nodes = page.locator("#page > .element");
  await nodes.first().click();
  await nodes.last().click({ modifiers: ["Shift"] });
  await expect(page.locator("#page > .element.selected")).toHaveCount(2);
  const before = await geometry(page);
  const bounds = await nodes.first().boundingBox();
  await page.mouse.move(bounds.x + 15, bounds.y + 15);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 150, bounds.y + 15, { steps: 4 });
  await page.mouse.up();
  const moved = await geometry(page);
  expect(moved[1].x).toBe(716);
  expect(moved[1].x - moved[0].x).toBe(before[1].x - before[0].x);
  await nodes.last().click({ modifiers: ["Shift"] });
  await expect(page.locator("#page > .element.selected")).toHaveCount(1);
  await page.locator("#layer-list .layer-item").first().focus();
  await page.keyboard.press("Control+a");
  await expect(page.locator("#page > .element.selected")).toHaveCount(2);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.locator("#page > .element.selected")).toHaveCount(0);
});

test("duplicating a selection cannot create a project that exceeds the page limit", async ({ page }) => {
  await openProject(page, [Array.from({ length: 251 }, () => elements[1])]);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Duplicate selected objects" }).click();
  await expect(page.getByRole("status").filter({ hasText: "at most 500 objects" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(251);
});
