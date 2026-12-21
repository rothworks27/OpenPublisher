const { test, expect } = require("@playwright/test");
const { PDFDocument } = require("pdf-lib");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawnSync } = require("node:child_process");
const currentVersion = require("../package.json").version;

const fixture = path.join(__dirname, "fixtures", "version-1.openpublisher");
const formattedFixture = path.join(__dirname, "fixtures", "version-1-formatted.openpublisher");
const storageKey = "openpublisher.document.v1";

function contentOf(project) {
  return {
    name: project.name,
    pages: project.pages.map(page => ({
      elements: page.elements.map(({ id, ...element }) => element)
    }))
  };
}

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
  await expect(page.locator("#release-notice")).toContainText(currentVersion);
  await page.getByRole("button", { name: "See what's new" }).click();
  await expect(page.locator("#release-dialog")).toContainText(`Version ${currentVersion}`);
  await page.locator("#release-dialog .close-dialog").click();
  await page.getByRole("button", { name: /Page setup/ }).click();
  await page.locator("#paper-size").selectOption("a4");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator("#page-setup-label")).toHaveText("A4 · portrait");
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
  await expect(page.locator("#save-status")).toContainText("Saved in this tab");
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
  await expect(page.locator("#page-setup-label")).toHaveText("US Letter · portrait");
  await expect(page.locator("#page .element-text b")).toHaveText("Welcome to our gathering");
  await expect(page.locator("#page img")).toHaveCount(1);
  await expect.poll(() => page.locator("#page img").evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".page-item")).toHaveCount(2);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Sample gathering.openpublisher");
  const project = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  const original = JSON.parse(await fs.readFile(fixture, "utf8"));
  expect(project.version).toBe(1);
  expect(contentOf(project)).toEqual(contentOf(original));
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

test("a formatted version 1 script retains its layout and text on reopening", async ({ page }) => {
  await page.goto("/");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles(formattedFixture);
  await expect(page.locator("#document-name")).toHaveValue("Sample mystery script");
  await expect(page.locator("#page .element-text i")).toHaveText("Act One");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  const original = JSON.parse(await fs.readFile(formattedFixture, "utf8"));
  expect(contentOf(saved)).toEqual(contentOf(original));

  await page.reload();
  await expect(page.locator("#document-name")).toHaveValue("Sample mystery script");
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(page.locator("#page .element-text u")).toHaveText("Stage direction");
  await expect(page.locator("#page")).toContainText("The lights dim.");
});

test("a malformed project does not replace the current work", async ({ page }) => {
  await page.goto("/");
  await openFixture(page);
  await page.locator("#project-input").setInputFiles({
    name: "broken.openpublisher",
    mimeType: "application/json",
    buffer: Buffer.from("{ invalid json")
  });
  await expect(page.getByRole("status").filter({ hasText: "Could not open this project file." })).toBeVisible();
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

test("a new release is announced once and its history remains available", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("test-release-seeded")) {
      localStorage.setItem("openpublisher.lastSeenVersion", "0.1.0");
      sessionStorage.setItem("test-release-seeded", "yes");
    }
  });
  await page.goto("/");
  await openFixture(page);
  const savedDocument = await page.evaluate(key => localStorage.getItem(key), storageKey);
  await expect(page.locator("#release-notice")).toContainText(currentVersion);
  await page.getByRole("button", { name: "See what's new" }).click();
  const dialog = page.locator("#release-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(`Version ${currentVersion}`);
  await expect(dialog).toContainText("Version 0.1.0");
  await expect(dialog).toContainText("Your documents stay on your device");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#release-notice")).toBeHidden();
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(savedDocument);

  await page.reload();
  await expect(page.locator("#release-notice")).toBeHidden();
  await expect(page.locator("#document-name")).toHaveValue("Sample gathering");
  await page.getByRole("button", { name: "What's new", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Version 0.1.0");
});

test("dismissing an update is remembered even if local storage is full", async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === "openpublisher.lastSeenVersion") throw new Error("Storage is full");
      return setItem.call(this, key, value);
    };
  });
  await page.goto("/");
  await expect(page.locator("#release-notice")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss update notice" }).click();
  await expect(page.locator("#release-notice")).toBeHidden();
  await page.reload();
  await expect(page.locator("#release-notice")).toBeHidden();
  await expect(page.locator("#page")).toContainText("Sunday");
});

test("release notes check catches a changelog that was not regenerated", async ({}, testInfo) => {
  const root = testInfo.outputPath("release-check");
  await fs.mkdir(path.join(root, "scripts"), { recursive: true });
  await fs.copyFile(path.resolve(__dirname, "..", "scripts", "update-release-notes.cjs"), path.join(root, "scripts", "update-release-notes.cjs"));
  await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ version: "1.0.0" }));
  await fs.writeFile(path.join(root, "CHANGELOG.md"), "# Changelog\n\n## [1.0.0] - 2026-12-20\n\n- First release.\n");
  await fs.writeFile(path.join(root, "index.html"), '<link href="styles.css"><script src="release-notes.js"></script><script src="app.js"></script>');
  const script = path.join(root, "scripts", "update-release-notes.cjs");
  expect(spawnSync(process.execPath, [script]).status).toBe(0);
  expect(await fs.readFile(path.join(root, "index.html"), "utf8")).toContain('src="app.js?v=1.0.0"');
  expect(spawnSync(process.execPath, [script, "--check"]).status).toBe(0);
  await fs.appendFile(path.join(root, "CHANGELOG.md"), "- A later edit.\n");
  expect(spawnSync(process.execPath, [script, "--check"]).status).not.toBe(0);
});
