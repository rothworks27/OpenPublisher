const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const fixture = path.join(__dirname, "fixtures", "version-1.openpublisher");
const storageKey = "openpublisher.document.v1";

async function openFixture(page) {
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(fixture);
  await expect(page.locator("#document-name")).toHaveValue("Sample gathering");
}

test("the app also opens directly from a local file", async ({ page }) => {
  const file = pathToFileURL(path.resolve(__dirname, "..", "index.html")).href;
  await page.goto(file);
  await expect(page.getByRole("heading", { name: "Made for your moments." })).toBeVisible();
  await expect(page.locator("#page")).toContainText("Sunday");
});

test("editing, moving and adding pages survive a browser reload", async ({ page }) => {
  await page.goto("/");
  await page.locator("#add-text").click();
  await page.locator("#page .editing [contenteditable=true]").fill("A new scene");
  await page.locator("#add-shape").click();

  const shape = page.locator("#page .element.selected");
  const before = await shape.boundingBox();
  const leftBefore = await shape.evaluate(element => parseFloat(element.style.left));
  await page.mouse.move(before.x + 30, before.y + 30);
  await page.mouse.down();
  await page.mouse.move(before.x + 80, before.y + 60, { steps: 4 });
  await page.mouse.up();
  const leftAfter = await shape.evaluate(element => parseFloat(element.style.left));
  expect(leftAfter).toBeGreaterThan(leftBefore);

  await page.getByRole("button", { name: "Add a page" }).click();
  await page.locator("#add-text").click();
  await page.locator("#page .editing [contenteditable=true]").fill("The second page");
  await expect(page.locator("#save-status")).toContainText("Saved locally");
  await page.reload();

  await expect(page.locator(".page-item")).toHaveCount(2);
  await expect(page.locator("#page")).toContainText("A new scene");
  const savedShape = page.locator("#page .element").filter({ hasNot: page.locator(".element-text, img") }).last();
  await expect.poll(() => savedShape.evaluate(element => parseFloat(element.style.left))).toBeCloseTo(leftAfter, 1);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page")).toContainText("The second page");
});

test("a version 1 project with text, shapes and images can be saved and reopened", async ({ page }) => {
  await page.goto("/");
  await openFixture(page);
  await expect(page.locator("#page .element-text b")).toHaveText("Welcome to our gathering");
  await expect(page.locator("#page img")).toHaveCount(1);
  await expect.poll(() => page.locator("#page img").evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".page-item")).toHaveCount(2);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Sample gathering.openpublisher");
  const project = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  const original = JSON.parse(await fs.readFile(fixture, "utf8"));
  expect(project.version).toBe(1);
  expect(project.pages.map(page => page.elements.map(element => element.type))).toEqual([
    ["text", "shape", "image"], ["text"]
  ]);
  expect(project.pages[0].elements[0].html).toContain("Welcome to our gathering");
  expect(project.pages[0].elements[1]).toMatchObject({ x: 80, y: 200, w: 200, h: 80, color: "#dce9dc" });
  expect(project.pages[0].elements[2].src).toBe(original.pages[0].elements[2].src);
  expect(project.pages[1].elements[0].html).toContain("The story begins.");

  await page.getByRole("button", { name: "Add a page" }).click();
  await expect(page.locator(".page-item")).toHaveCount(3);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(await download.path());
  await expect(page.locator(".page-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page")).toContainText("The story begins.");
});

test("a malformed project does not replace the current work", async ({ page }) => {
  await page.goto("/");
  await openFixture(page);
  await page.locator("#project-input").setInputFiles({
    name: "broken.openpublisher",
    mimeType: "application/json",
    buffer: Buffer.from("{ invalid json")
  });
  await expect(page.getByRole("status")).toContainText("Could not open this project file.");
  await expect(page.locator("#document-name")).toHaveValue("Sample gathering");
  await expect(page.locator(".page-item")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("#document-name")).toHaveValue("Sample gathering");
});

test("unreadable browser storage is not overwritten on load or reload", async ({ page }) => {
  await page.addInitScript(key => {
    if (!sessionStorage.getItem("test-seeded")) {
      localStorage.setItem(key, "unreadable project");
      sessionStorage.setItem("test-seeded", "yes");
    }
  }, storageKey);
  await page.goto("/");
  await expect(page.locator("#save-status")).toContainText("Could not restore");
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe("unreadable project");
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Could not restore");
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe("unreadable project");
});

test("printing prepares every page and produces a letter-sized PDF", async ({ page }) => {
  await page.goto("/");
  await openFixture(page);
  await page.evaluate(() => { window.print = () => { window.printCalled = true; }; });
  await page.getByRole("button", { name: "Print / PDF" }).click();
  expect(await page.evaluate(() => window.printCalled)).toBe(true);
  await expect(page.locator("#print-pages .print-page")).toHaveCount(2);
  await expect(page.locator("#print-pages .print-page").nth(0)).toContainText("Welcome to our gathering");
  await expect(page.locator("#print-pages .print-page").nth(1)).toContainText("The story begins.");

  const pdf = await PDFDocument.load(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
  expect(pdf.getPageCount()).toBe(2);
  for (const pdfPage of pdf.getPages()) {
    expect(pdfPage.getWidth()).toBeCloseTo(612, 0);
    expect(pdfPage.getHeight()).toBeCloseTo(792, 0);
  }
});

test("feedback offers public issue links without sending document contents", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Feedback" }).click();
  const dialog = page.locator("#feedback-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Issues are public");
  await expect(dialog).toContainText("GitHub account");
  const links = await dialog.locator(".feedback-option").evaluateAll(anchors => anchors.map(anchor => ({
    href: anchor.href, target: anchor.target, rel: anchor.rel
  })));
  expect(links).toHaveLength(2);
  for (const link of links) {
    const url = new URL(link.href);
    expect(url.origin + url.pathname).toBe("https://github.com/rothworks27/OpenPublisher/issues/new");
    expect(url.searchParams.get("title")).toBeTruthy();
    expect(url.searchParams.get("body")).toBeTruthy();
    expect(url.search).not.toContain("Sunday");
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
  }
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).not.toBeVisible();
});
