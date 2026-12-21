const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=";
const objects = [
  { type: "text", x: 40, y: 80, w: 200, h: 100, html: "<b>Copy me</b>", font: "Georgia", size: 20, color: "#354b3c", align: "left" },
  { type: "shape", x: 280, y: 100, w: 100, h: 80, color: "#ff0000", gradient: { color: "#ffffff", angle: 90 }, shadow: { color: "#000000", opacity: 40, x: 4, y: 4, blur: 8 } },
  { type: "image", x: 450, y: 100, w: 80, h: 80, src: image }
];

async function openProject(page) {
  await page.goto("/");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "clipboard.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, name: "Clipboard test", pages: [{ elements: objects }, { elements: [] }] }))
  });
  await expect(page.locator("#document-name")).toHaveValue("Clipboard test");
}

async function mockClipboard(page, denied = false) {
  await page.evaluate(denied => {
    window.testClipboard = "";
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async value => { if (denied) throw new Error("denied"); window.testClipboard = value; },
      readText: async () => { if (denied) throw new Error("denied"); return window.testClipboard; }
    } });
  }, denied);
}

async function clipboardEvent(page, type, value = null, selector = "body") {
  return page.locator(selector).evaluate((target, { type, value }) => {
    const data = new DataTransfer();
    if (value !== null) data.setData("text/plain", value);
    const event = new ClipboardEvent(type, { bubbles: true, cancelable: true, clipboardData: data });
    target.dispatchEvent(event);
    return { prevented: event.defaultPrevented, text: data.getData("text/plain") };
  }, { type, value });
}

test("copy and cut mixed objects across pages with undo, redo, and project reopening", async ({ page }) => {
  await openProject(page);
  await mockClipboard(page);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.testClipboard.startsWith("OpenPublisher objects v1:"))).toBe(true);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.locator("#page > .element.selected")).toHaveCount(3);
  await expect(page.locator("#page .element-text b")).toHaveText("Copy me");
  await expect(page.locator("#page img")).toHaveAttribute("src", image);
  await expect(page.locator("#page > .element").nth(1)).toHaveCSS("background-image", /linear-gradient/);
  const ids = await page.locator("#page > .element").evaluateAll(nodes => nodes.map(node => node.dataset.id));
  expect(new Set(ids).size).toBe(3);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await page.getByRole("button", { name: "Cut", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  expect(saved.pages.map(page => page.elements.map(item => item.type))).toEqual([
    ["text", "shape", "image"], ["text", "shape", "image"]
  ]);
  expect(saved.pages[1].elements[1].shadow).toEqual(objects[1].shadow);
  expect(saved.pages[1].elements[2].src).toBe(image);
  await page.reload();
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page .element-text b")).toHaveText("Copy me");
});

test("denied clipboard never cuts originals; local copying is explicit and invalid content is not pasted", async ({ page }) => {
  await openProject(page);
  await mockClipboard(page, true);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Cut", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nothing was cut" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied inside OpenPublisher" })).toBeVisible();
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "in-app copy" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await mockClipboard(page);
  await page.evaluate(() => { window.testClipboard = "unrelated text"; });
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "does not contain OpenPublisher objects" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(3);
});

test("clipboard events handle objects but leave native text editing untouched", async ({ page }) => {
  await openProject(page);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.evaluate(() => {
    document.addEventListener("copy", event => {
      window.sawNativeCopy = true;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true, once: true });
  });
  await page.locator("#layer-list .layer-item").first().focus();
  await page.keyboard.press("Control+c");
  expect(await page.evaluate(() => window.sawNativeCopy)).toBe(true);
  const copied = await clipboardEvent(page, "copy");
  expect(copied.prevented).toBe(true);
  expect(copied.text).toContain("OpenPublisher objects v1:");
  await page.getByRole("button", { name: "Go to page 2" }).click();
  expect((await clipboardEvent(page, "paste", copied.text)).prevented).toBe(true);
  await expect(page.locator("#page > .element")).toHaveCount(3);
  const cut = await clipboardEvent(page, "cut");
  expect(cut.prevented).toBe(true);
  await expect(page.locator("#page > .element")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.locator("#layer-list").getByRole("button", { name: /Text: Copy me/ }).click();
  await page.getByRole("button", { name: "Edit text", exact: true }).click();
  expect((await clipboardEvent(page, "copy", null, "#page .editing .element-text")).prevented).toBe(false);
  expect((await clipboardEvent(page, "cut", null, "#page .editing .element-text")).prevented).toBe(false);
  expect((await clipboardEvent(page, "paste", "normal text", "#page .editing .element-text")).prevented).toBe(false);
  expect((await clipboardEvent(page, "paste", "normal text", "#document-name")).prevented).toBe(false);
});

test("clipboard events without clipboard data do not cut objects", async ({ page }) => {
  await openProject(page);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  const prevented = await page.evaluate(() => {
    const event = new ClipboardEvent("cut", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(page.getByRole("status").filter({ hasText: "Nothing was cut" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(3);
});

test("a delayed clipboard write cannot cut a different page or changed selection", async ({ page }) => {
  await openProject(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: () => new Promise(resolve => { window.completeWrite = resolve; })
    } });
  });
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Cut", exact: true }).click();
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await page.evaluate(() => window.completeWrite());
  await expect(page.getByRole("status").filter({ hasText: "Nothing was cut" })).toBeVisible();
  await page.getByRole("button", { name: "Go to page 1" }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
});

test("pasting cannot create a backup that exceeds the reopen limit", async ({ page }) => {
  await openProject(page);
  await mockClipboard(page);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.testClipboard.length)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await page.evaluate(() => {
    const OriginalBlob = window.Blob;
    window.Blob = class extends OriginalBlob {
      get size() { return 50 * 1024 * 1024 + 1; }
    };
  });
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "too large to reopen" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(0);
  await page.getByRole("button", { name: "Go to page 1" }).click();
  await expect(page.locator("#page > .element")).toHaveCount(3);
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  await page.getByRole("button", { name: "Duplicate selected objects" }).click();
  await expect(page.getByRole("status").filter({ hasText: "too large to reopen" })).toBeVisible();
  await expect(page.locator("#page > .element")).toHaveCount(3);
});
