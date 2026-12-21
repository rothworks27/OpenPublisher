const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

function project(name, content) {
  return {
    version: 1, name, pages: [{ elements: [{
      type: "text", x: 80, y: 80, w: 240, h: 120, html: content,
      font: "Georgia", size: 20, color: "#354b3c", align: "left"
    }] }]
  };
}

async function openProject(page, name, content) {
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: `${name}.openpublisher`, mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project(name, content)))
  });
  await expect(page.locator("#document-name")).toHaveValue(name);
  await expect(page.locator("#page .element-text")).toHaveText(content);
  await expect(page.locator("#save-status")).toContainText(/Saved locally|Saved in this tab/);
}

test("separate tabs recover their own projects without relying on unload handlers", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const add = window.addEventListener;
    window.addEventListener = function(type, ...args) {
      if (type !== "beforeunload") return add.call(this, type, ...args);
    };
  });
  try {
    const first = await context.newPage();
    await first.goto("http://127.0.0.1:4173");
    await openProject(first, "First project", "First content");
    const second = await context.newPage();
    await second.goto("http://127.0.0.1:4173");
    await openProject(second, "Second project", "Second content");
    await first.reload();
    await expect(first.locator("#document-name")).toHaveValue("First project");
    await expect(first.locator("#page .element-text")).toHaveText("First content");
    await second.reload();
    await expect(second.locator("#document-name")).toHaveValue("Second project");
    await expect(second.locator("#page .element-text")).toHaveText("Second content");

    const downloadPromise = first.waitForEvent("download");
    await first.locator("#save-project").click();
    const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
    expect(saved.name).toBe("First project");
    expect(saved.pages[0].elements[0].html).toBe("First content");
  } finally {
    await context.close();
  }
});

test("a tab opened from another tab can diverge without overwriting its source", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const add = window.addEventListener;
    window.addEventListener = function(type, ...args) {
      if (type !== "beforeunload") return add.call(this, type, ...args);
    };
  });
  try {
    const first = await context.newPage();
    await first.goto("http://127.0.0.1:4173");
    await openProject(first, "Source", "Source content");
    const popupPromise = first.waitForEvent("popup");
    await first.evaluate(() => window.open(location.href, "_blank"));
    const second = await popupPromise;
    await second.waitForLoadState("load");
    await expect(second.locator("#document-name")).toHaveValue("Source");
    await openProject(second, "Other", "Other content");
    await first.reload();
    await expect(first.locator("#document-name")).toHaveValue("Source");
    await second.reload();
    await expect(second.locator("#document-name")).toHaveValue("Other");
  } finally {
    await context.close();
  }
});

test("New tab starts from the current document and can open a different project", async ({ context, page }) => {
  await page.goto("/");
  await page.locator("#document-name").fill("Current project");
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Open another tab" }).click();
  const second = await opened;
  await second.waitForLoadState("load");
  await expect(second.locator("#document-name")).toHaveValue("Current project");
  await openProject(second, "Different project", "Different content");
  await expect(page.locator("#document-name")).toHaveValue("Current project");
  await page.reload();
  await expect(page.locator("#document-name")).toHaveValue("Current project");
  await second.close();
});

test("a legacy browser-saved project is migrated without being replaced by another tab", async ({ page }) => {
  await page.addInitScript(value => {
    if (!sessionStorage.getItem("test-seeded")) {
      localStorage.setItem("openpublisher.document.v1", JSON.stringify(value));
      sessionStorage.setItem("test-seeded", "yes");
    }
  }, project("Legacy project", "Legacy content"));
  await page.goto("/");
  await expect(page.locator("#document-name")).toHaveValue("Legacy project");
  await page.evaluate(value => localStorage.setItem("openpublisher.document.v1", JSON.stringify(value)), project("Other project", "Other content"));
  await page.reload();
  await expect(page.locator("#document-name")).toHaveValue("Legacy project");
  await expect(page.locator("#page .element-text")).toHaveText("Legacy content");
});

test("unreadable tab recovery data and the older browser copy are not overwritten", async ({ page }) => {
  await page.addInitScript(value => {
    if (!sessionStorage.getItem("test-seeded")) {
      sessionStorage.setItem("openpublisher.tab-document.v1", "unreadable tab data");
      localStorage.setItem("openpublisher.document.v1", JSON.stringify(value));
      sessionStorage.setItem("test-seeded", "yes");
    }
  }, project("Legacy project", "Legacy content"));
  await page.goto("/");
  await expect(page.locator("#save-status")).toContainText("Could not restore");
  await page.reload();
  await expect(page.locator("#save-status")).toContainText("Could not restore");
  expect(await page.evaluate(() => sessionStorage.getItem("openpublisher.tab-document.v1"))).toBe("unreadable tab data");
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("openpublisher.document.v1"))).name).toBe("Legacy project");
});

test("unavailable tab storage is clearly reported and project backup still works", async ({ page }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (this === sessionStorage && key === "openpublisher.tab-document.v1") throw new Error("unavailable");
      return set.call(this, key, value);
    };
  });
  await page.goto("/");
  await expect(page.locator("#save-status")).toContainText("Not saved in this tab");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "test.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project("Unsaved tab", "Keep this")))
  });
  await expect(page.getByRole("status").filter({ hasText: "browser recovery is limited" })).toBeVisible();
  await expect(page.locator("#save-status")).toContainText("Not saved in this tab");
  const download = page.waitForEvent("download");
  await page.locator("#save-project").click();
  const saved = JSON.parse(await fs.readFile(await (await download).path(), "utf8"));
  expect(saved.pages[0].elements[0].html).toBe("Keep this");
});

test("tab recovery also works when opening index.html directly", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const add = window.addEventListener;
    window.addEventListener = function(type, ...args) {
      if (type !== "beforeunload") return add.call(this, type, ...args);
    };
  });
  try {
    const url = pathToFileURL(path.resolve(__dirname, "..", "index.html")).href;
    const first = await context.newPage();
    await first.goto(url);
    await openProject(first, "Local first", "Local first content");
    const second = await context.newPage();
    await second.goto(url);
    await openProject(second, "Local second", "Local second content");
    await first.reload();
    await expect(first.locator("#document-name")).toHaveValue("Local first");
    await second.reload();
    await expect(second.locator("#document-name")).toHaveValue("Local second");
  } finally {
    await context.close();
  }
});
