const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

test.use({ viewport: { width: 1280, height: 900 } });

function textBox(html, overrides = {}) {
  return {
    type: "text", x: 100, y: 120, w: 400, h: 150, html,
    font: "Georgia", size: 20, color: "#354b3c", align: "left",
    ...overrides
  };
}

async function openProject(page, pages) {
  const project = { version: 1, name: "History test", pages: pages.map(elements => ({ elements })) };
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "history.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect(page.locator("#document-name")).toHaveValue("History test");
}

test("typing in a new text box replaces its instructions and survives undo and reopening", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  await page.locator("#add-text").click();
  await page.keyboard.type("A new scene");
  await expect(page.locator("#page .editing .element-text")).toHaveText("A new scene");

  await page.keyboard.press("Control+z");
  await expect(page.locator("#page .editing .element-text")).toHaveText("Double-click to edit text");
  await page.keyboard.press("Control+y");
  await expect(page.locator("#page .editing .element-text")).toHaveText("A new scene");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page .element-text")).toHaveText("A new scene");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  await expect(page.locator("#page .element-text")).toHaveText("A new scene");

  await page.locator("#page .element-text").dblclick();
  await page.keyboard.type(" again");
  await expect(page.locator("#page .editing .element-text")).toHaveText("A new scene again");
});

test("typing can be undone and redone while editing, and a new edit clears redo", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const redo = page.getByRole("button", { name: "Redo", exact: true });
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await page.locator("#add-text").click();
  let editor = page.locator("#page .editing [contenteditable=true]");
  await editor.fill("A new scene");
  await page.keyboard.press("Control+z");
  editor = page.locator("#page .editing [contenteditable=true]");
  await expect(editor).toHaveText("Double-click to edit text");
  await expect(editor).toBeFocused();
  await page.keyboard.press("Control+Shift+z");
  await expect(page.locator("#page .editing [contenteditable=true]")).toHaveText("A new scene");
  await page.keyboard.press("Control+z");
  await page.locator("#page .editing [contenteditable=true]").fill("A different scene");
  await expect(redo).toBeDisabled();
  await expect(page.locator("#page .element-text")).toHaveText("A different scene");
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page .element-text")).toHaveText("A different scene");
  await expect(undo).toBeDisabled();
});

test("partial text formatting is one undoable change", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[textBox("Hello there")]]);
  await page.locator("#page .element-text").dblclick();
  await page.locator("#page .editing .element-text").evaluate(element => {
    const range = document.createRange();
    range.setStart(element.firstChild, 0);
    range.setEnd(element.firstChild, 5);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await expect.poll(() => page.evaluate(() => window.getSelection().toString())).toBe("Hello");
  await page.locator('[data-command="bold"]').click();
  await expect(page.locator("#page .element-text b")).toHaveText("Hello");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page .element-text")).toHaveText("Hello there");
  await expect(page.locator("#page .element-text b")).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#page .element-text b")).toHaveText("Hello");
});

test("page and object deletion can be undone without losing their contents", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[textBox("Page one")], [textBox("Page two")]]);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator(".page-item.selected .page-delete").click();
  await expect(page.locator(".page-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page-position")).toHaveText("Page 2 of 2");
  await expect(page.locator("#page .element-text")).toHaveText("Page two");
  await page.locator("#page .element-text").click();
  await page.getByRole("button", { name: "Delete selected element" }).click();
  await expect(page.locator("#page .element-text")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#page .element-text")).toHaveText("Page two");
  await page.keyboard.press("Control+y");
  await expect(page.locator("#page .element-text")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#page .element-text")).toHaveText("Page two");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pages.map(page => page.elements[0].html)).toEqual(["Page one", "Page two"]);
});

test("moving and resizing are each a single undoable change", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[textBox("Move me")]]);
  await page.locator("#page .element-text").click({ position: { x: 10, y: 10 } });
  const selected = page.locator("#page .element.selected");
  const original = await selected.evaluate(element => ({ x: parseFloat(element.style.left), h: parseFloat(element.style.height) }));
  const box = await selected.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 70, { steps: 4 });
  await page.mouse.up();
  const moved = await selected.evaluate(element => parseFloat(element.style.left));
  expect(moved).toBeGreaterThan(original.x);
  const handle = await page.locator("#page .resize-handle").boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + 60, { steps: 4 });
  await page.mouse.up();
  expect(await selected.evaluate(element => parseFloat(element.style.height))).toBeGreaterThan(original.h);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => selected.evaluate(element => parseFloat(element.style.height))).toBe(original.h);
  await expect.poll(() => selected.evaluate(element => parseFloat(element.style.left))).toBe(moved);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => selected.evaluate(element => parseFloat(element.style.left))).toBe(original.x);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect.poll(() => selected.evaluate(element => parseFloat(element.style.left))).toBe(moved);
});

test("opening a different project clears history without changing the opened file", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  await page.locator("#add-shape").click();
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();
  await openProject(page, [[textBox("Fresh document")]]);
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo", exact: true })).toBeDisabled();
  await page.keyboard.press("Control+z");
  await expect(page.locator("#page .element-text")).toHaveText("Fresh document");
});

test("an image can be restored after deletion and remains in the saved project", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=", "base64");
  await page.locator("#image-input").setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: png });
  const image = page.locator("#page img");
  await expect(image).toHaveCount(1);
  const source = await image.getAttribute("src");
  await page.getByRole("button", { name: "Delete selected element" }).click();
  await expect(image).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(image).toHaveAttribute("src", source);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pages[0].elements[0].src).toBe(source);
});

test("document names and page additions participate in history", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [[]]);
  const name = page.locator("#document-name");
  await name.fill("New title");
  await name.press("Control+z");
  await expect(name).toHaveValue("History test");
  await expect(name).toBeFocused();
  await name.press("Control+y");
  await expect(name).toHaveValue("New title");
  await page.getByRole("button", { name: "Add a page" }).click();
  await expect(page.locator(".page-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".page-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator(".page-item")).toHaveCount(2);
  await expect(name).toHaveValue("New title");
});
