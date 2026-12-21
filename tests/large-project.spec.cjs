const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

const publication = {
  version: 1, name: "Large project",
  pages: [{ elements: [{
    type: "text", x: 80, y: 80, w: 240, h: 120, html: "<b>Preserved words</b>",
    font: "Georgia", size: 20, color: "#354b3c", align: "left"
  }] }]
};

test("a project over the former size limit can be opened without replacing work on cancellation", async ({ page }, testInfo) => {
  const file = testInfo.outputPath("large.openpublisher");
  await fs.writeFile(file, JSON.stringify(publication));
  const handle = await fs.open(file, "a");
  try {
    const padding = Buffer.alloc(1024 * 1024, 32);
    for (let i = 0; i < 50; i++) await handle.write(padding);
  } finally {
    await handle.close();
  }
  try {
    await page.goto("/");
    const originalName = await page.locator("#document-name").inputValue();
    page.once("dialog", dialog => dialog.dismiss());
    await page.locator("#project-input").setInputFiles(file);
    await expect(page.locator("#document-name")).toHaveValue(originalName);

    const messages = [];
    page.on("dialog", async dialog => { messages.push(dialog.message()); await dialog.accept(); });
    await page.locator("#project-input").setInputFiles(file);
    await expect(page.locator("#document-name")).toHaveValue("Large project", { timeout: 30000 });
    await expect(page.locator("#page .element-text b")).toHaveText("Preserved words");
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain("large project");
    expect(messages[1]).toContain("replaces the current document");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save project backup", exact: true }).click();
    const download = await downloadPromise;
    const saved = JSON.parse(await fs.readFile(await download.path(), "utf8"));
    expect(saved.pages[0].elements[0].html).toBe("<b>Preserved words</b>");
    await page.reload();
    await expect(page.locator("#page .element-text b")).toHaveText("Preserved words");
  } finally {
    await fs.unlink(file);
  }
});

test("a large backup warns before download and cancellation preserves the document", async ({ page }) => {
  await page.goto("/");
  await page.locator("#add-text").click();
  await page.keyboard.type("Keep this");
  await page.evaluate(() => {
    const OriginalBlob = window.Blob;
    window.Blob = class extends OriginalBlob {
      get size() { return 50 * 1024 * 1024 + 1; }
    };
  });
  let message = "";
  page.once("dialog", async dialog => { message = dialog.message(); await dialog.dismiss(); });
  const noDownload = page.waitForEvent("download", { timeout: 500 }).catch(() => null);
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  expect(await noDownload).toBeNull();
  expect(message).toContain("browser storage");
  await expect(page.locator("#page .element-text").last()).toHaveText("Keep this");

  page.once("dialog", dialog => dialog.accept());
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pages[0].elements.at(-1).html).toBe("Keep this");
});

test("storage failure is reported after opening and a backup remains downloadable", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === "openpublisher.document.v1") throw new Error("Storage full");
      return setItem.call(this, key, value);
    };
    Object.defineProperty(File.prototype, "size", { configurable: true, get: () => 50 * 1024 * 1024 + 1 });
  });
  page.on("dialog", dialog => dialog.accept());
  await page.locator("#project-input").setInputFiles({
    name: "large.openpublisher", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(publication))
  });
  await expect(page.locator("#document-name")).toHaveValue("Large project");
  await expect(page.locator("#save-status")).toContainText("Saved in this tab only");
  await expect(page.getByRole("status").filter({ hasText: "browser recovery is limited" })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project backup", exact: true }).click();
  const saved = JSON.parse(await fs.readFile(await (await downloadPromise).path(), "utf8"));
  expect(saved.pages[0].elements[0].html).toBe("<b>Preserved words</b>");
});
