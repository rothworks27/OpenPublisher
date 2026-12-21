const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");

async function openProject(page, elements) {
  const project = { version: 1, name: "Shape styles", pages: [{ elements }] };
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "shape-styles.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project))
  });
  await expect(page.locator("#document-name")).toHaveValue("Shape styles");
}

test("gradient and shadow styles preview, undo, persist and print", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [{ type: "shape", x: 100, y: 120, w: 240, h: 160, color: "#abc" }]);
  await page.locator("#page .element").click();
  await page.getByRole("button", { name: "Shape style" }).click();
  await expect(page.locator("#shape-first-color")).toHaveValue("#aabbcc");
  await page.locator("#shape-fill-mode").selectOption("gradient");
  await page.locator("#shape-first-color").fill("#ff0000");
  await page.locator("#shape-second-color").fill("#0000ff");
  await page.locator("#shape-angle").fill("45");
  await page.locator("#shape-shadow-enabled").check();
  await page.locator("#shape-shadow-color").fill("#123456");
  await page.locator("#shape-shadow-opacity").fill("40");
  await page.locator("#shape-shadow-x").fill("6");
  await page.locator("#shape-shadow-y").fill("8");
  await page.locator("#shape-shadow-blur").fill("10");
  await expect(page.locator("#shape-style-preview")).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await expect(page.locator("#shape-style-preview")).toHaveCSS("box-shadow", /rgba\(18, 52, 86, 0.4\)/);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  const shape = page.locator("#page .element");
  await expect(shape).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await expect(shape).toHaveCSS("box-shadow", /rgba\(18, 52, 86, 0.4\)/);
  await expect(page.locator(".thumbnail-content .element")).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(shape).toHaveCSS("background-image", "none");
  await expect(shape).toHaveCSS("box-shadow", "none");
  await expect(shape).toHaveCSS("background-color", "rgb(170, 187, 204)");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(shape).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page .element")).toHaveCSS("box-shadow", /rgba\(18, 52, 86, 0.4\)/);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  expect(saved.pages[0].elements[0]).toMatchObject({
    color: "#ff0000", gradient: { color: "#0000ff", angle: 45 },
    shadow: { color: "#123456", opacity: 40, x: 6, y: 8, blur: 10 }
  });
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  await expect(page.locator("#page .element")).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF", exact: true }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  const printed = page.locator("#print-pages .element");
  await expect(printed).toHaveCSS("background-image", /linear-gradient\(45deg/);
  await expect(printed).toHaveCSS("box-shadow", /rgba\(18, 52, 86, 0.4\)/);
  const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  expect(pdf.getPageCount()).toBe(1);
});

test("shape effects can be cancelled or removed without changing other objects", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [{
    type: "shape", x: 100, y: 120, w: 240, h: 160, color: "#ff0000",
    gradient: { color: "#0000ff", angle: 90 }, shadow: { color: "#000000", opacity: 25, x: 4, y: 4, blur: 8 }
  }]);
  await page.locator("#page .element").click();
  await page.getByRole("button", { name: "Shape style" }).click();
  await page.locator("#shape-fill-mode").selectOption("none");
  await page.locator("#shape-shadow-enabled").uncheck();
  await page.getByRole("dialog", { name: "Shape style" }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#page .element")).toHaveCSS("background-image", /linear-gradient/);
  await page.getByRole("button", { name: "Shape style" }).click();
  await page.locator("#shape-fill-mode").selectOption("none");
  await page.locator("#shape-shadow-enabled").uncheck();
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator("#page .element")).toHaveCSS("background-image", "none");
  await expect(page.locator("#page .element")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#page .element")).toHaveCSS("box-shadow", "none");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#page .element")).toHaveCSS("background-image", /linear-gradient/);
  await expect(page.locator("#page .element")).not.toHaveCSS("box-shadow", "none");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
  await page.reload();
  await expect(page.locator("#page .element")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#page .element")).toHaveCSS("background-image", "none");
  await expect(page.locator("#page .element")).toHaveCSS("box-shadow", "none");
});

test("invalid saved shape effects cannot overwrite an existing project", async ({ page }) => {
  await page.goto("/");
  await openProject(page, [{ type: "shape", x: 100, y: 120, w: 240, h: 160, color: "#aabbcc" }]);
  await page.locator("#project-input").setInputFiles({
    name: "invalid.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, name: "Invalid", pages: [{ elements: [{
      type: "shape", x: 100, y: 120, w: 240, h: 160, color: "#aabbcc",
      gradient: { color: "#ffffff", angle: 361 }
    }] }] }))
  });
  await expect(page.locator("#toast")).toContainText("Could not open this project file.");
  await expect(page.locator("#document-name")).toHaveValue("Shape styles");
  await page.reload();
  await expect(page.locator("#document-name")).toHaveValue("Shape styles");
});

test("shape styling is visible and the header remains readable in the narrow layout", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 900 });
  await page.goto("/");
  await page.locator("#add-shape").click();
  const style = await page.locator("#show-shape-style").boundingBox();
  const toolbar = await page.locator(".toolbar").boundingBox();
  expect(style.x).toBeGreaterThanOrEqual(toolbar.x);
  expect(style.x + style.width).toBeLessThanOrEqual(toolbar.x + toolbar.width);
  const title = await page.locator("#document-name").boundingBox();
  const feedback = await page.locator("#show-feedback").boundingBox();
  expect(title.x + title.width).toBeLessThanOrEqual(feedback.x);
  await page.locator("#show-shape-style").click();
  await expect(page.getByRole("dialog", { name: "Shape style" })).toBeVisible();
});
