const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

test("new trifold text avoids existing text and survives undo and reopening", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Start with a template/ }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator('[data-template="trifold"]').click();
  await page.locator("#add-text").focus();
  await page.keyboard.press("Enter");
  const added = page.locator("#page .element.selected");
  await expect(added.locator("[contenteditable=true]")).toBeFocused();
  const result = await page.locator("#page").evaluate(node => {
    const elements = [...node.querySelectorAll(".element")];
    const rect = element => ({
      x: parseFloat(element.style.left), y: parseFloat(element.style.top),
      w: parseFloat(element.style.width), h: parseFloat(element.style.height)
    });
    const inserted = rect(elements.at(-1));
    const overlaps = elements.slice(0, -1).some(element => {
      const other = rect(element);
      return inserted.x < other.x + other.w && inserted.x + inserted.w > other.x &&
        inserted.y < other.y + other.h && inserted.y + inserted.h > other.y;
    });
    return { inserted, overlaps };
  });
  expect(result.overlaps).toBe(false);
  expect(result.inserted.x).toBeGreaterThanOrEqual(0);
  expect(result.inserted.y + result.inserted.h).toBeLessThanOrEqual(816);
  for (const fold of [348, 702]) {
    expect(result.inserted.x < fold && result.inserted.x + result.inserted.w > fold).toBe(false);
  }
  await page.keyboard.type("New announcement");
  await page.locator("#undo").click();
  await page.locator("#undo").click();
  await expect(page.locator("#page .element")).toHaveCount(6);
  await page.locator("#redo").click();
  await page.locator("#redo").click();
  await expect(page.locator("#page .element-text").last()).toHaveText("New announcement");

  const download = page.waitForEvent("download");
  await page.locator("#save-project").click();
  const saved = JSON.parse(await fs.readFile(await (await download).path(), "utf8"));
  const item = saved.pages[0].elements.at(-1);
  expect({ x: item.x, y: item.y, w: item.w, h: item.h }).toEqual(result.inserted);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await (await download).path());
  await expect(page.locator("#page .element-text").last()).toHaveText("New announcement");
});

test("repeated shape and image insertion avoids existing objects on a blank page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Start with a template/ }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator('[data-template="blank"]').click();
  await page.locator("#add-shape").click();
  await page.locator("#add-shape").click();
  await page.locator("#image-input").setInputFiles({
    name: "dot.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64")
  });
  await expect(page.locator("#page .element")).toHaveCount(3);
  const positions = await page.locator("#page .element").evaluateAll(nodes => nodes.map(node => ({
    x: parseFloat(node.style.left), y: parseFloat(node.style.top),
    w: parseFloat(node.style.width), h: parseFloat(node.style.height)
  })));
  for (let i = 0; i < positions.length; i++) {
    const a = positions[i];
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(816);
    expect(a.y + a.h).toBeLessThanOrEqual(1056);
    for (const b of positions.slice(0, i)) {
      expect(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).toBe(false);
    }
  }
});

test("a crowded page warns when an inserted shape must overlap", async ({ page }) => {
  await page.goto("/");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "crowded.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, name: "Crowded", pages: [{ elements: [{
      type: "text", x: 0, y: 0, w: 816, h: 1056, html: "Existing content",
      font: "Georgia", size: 20, color: "#354b3c", align: "left"
    }] }] }))
  });
  await expect(page.locator("#document-name")).toHaveValue("Crowded");
  await page.locator("#add-shape").click();
  await expect(page.locator("#toast")).toContainText("page is crowded");
  await expect(page.locator("#page .element")).toHaveCount(2);
});
