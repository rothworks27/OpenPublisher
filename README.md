# OpenPublisher

A simple, private page-layout editor for making programs, scripts, and other printable documents. It runs locally in a modern browser; no account or installation is required.

## Get started

Open `index.html` in Microsoft Edge, Chrome, or another current browser. The sample program is ready to edit; choose **Start with a template** for a blank page or script.

- Double-click a text box to edit it. Select a box to move it, resize it, or format its contents.
- Use the toolbar's **Undo** and **Redo** buttons, or Ctrl/Cmd+Z and Ctrl+Y or Ctrl/Cmd+Shift+Z. History resets when you reload or open a different document.
- Use the left-hand tools to add text, images, shapes, and pages.
- New objects look for open space on the page. If the page is crowded, they may still cover something; drag them to another spot if needed. New trifold text boxes are sized for a panel.
- Use **Objects on this page** beneath the page list to select overlapping objects and change their front-to-back order. Select a covered text box and choose **Edit text** to edit it without changing its order.
- To work with several objects, Shift-click them on the page, or turn on **Select multiple** and choose them in the object list. Use **Select all** or **Clear** as needed. Drag a selected object to move the selection together, or use Duplicate or Delete. Select one object to resize or format it.
- Use **Copy**, **Cut**, and **Paste** in the object list, or Ctrl/Cmd+C, X, and V, to reuse selected objects on this page or another. Text editing keeps its usual clipboard behavior. The system clipboard may be shared or synced by your device. If access is denied, Copy and Paste can use a temporary in-app copy; Cut leaves the originals in place.
- Select a shape and choose **Shape style** for solid, gradient, or transparent fills and adjustable shadows. The preview shows the effect before you apply it.
- Choose **Page setup** above the page for US Letter or A4, in portrait or landscape. Changing the page size keeps objects in place and warns if they extend beyond the page.
- For a folded handout, choose **Start with a template → Trifold program**. Page 1 is the outside (fold-in flap, back, front cover); page 2 is the inside. Fold guides can also be enabled in Page setup and do not print.
- Choose **New tab** to work on another project while keeping the first open. Each tab has its own recovery copy while it remains open; use **Open** in that tab to choose a different project.
- Your current document is saved in that tab when browser storage is available. The browser-wide copy keeps only the most recently saved project, so use **Save backup** for each project. This downloads a new `.openpublisher` file; it does not overwrite a file you opened earlier.
- Use **Print / PDF** to print or to save a PDF from the browser's print dialog. Check the paper size and orientation in the print settings and disable browser headers and footers for best results.
- Use **Booklet** for a folded program preview and printout. Pages are scaled to fit two per landscape sheet side; check the dialog's duplex and manual-printing guidance and test your printer first.
- Print a trifold with **Print / PDF**, not Booklet. Choose landscape and two-sided printing (try flipping on the short edge), then fold the left outside panel inward and fold the front over it. Test a sheet first because printer settings vary.
- If text does not fit inside a text box, a warning appears on the box and before printing. Resize the box or edit the text so it fits.
- Use **Feedback** to suggest a feature or report a problem on GitHub. Submitting requires a free GitHub account. Issues are public; do not include private documents or information.
- An update notice appears when you open a new version. Select **What's new** on the left at any time to read the release history.

When using the hosted app, refresh or reopen the website to get updates. Keep downloaded backups of your projects.

This is an early, focused editor, not a complete replacement for Microsoft Publisher. It does not import Publisher `.pub` files. Browser storage can be cleared or fill up, so save project files regularly. Images are embedded in project files and can make them large; very large projects may be slow to open or may not fit in browser storage, so keep a downloaded backup.

## Contributing and testing

The app itself has no installation or build step. To run the regression suite, install Node.js 22 or newer and run:

```text
npm ci
npm run test:install
npm test
```

The Playwright tests use a local-only web server, Chromium, and synthetic project data. They cover editing, autosave, project compatibility, invalid files, feedback, and multi-page PDF output; they also check that the app opens directly as a local file. GitHub Actions runs the suite for pull requests and changes to `main`.

Before merging, review the change and check the passing browser tests. For changes affecting layout or printing, also check a representative document and a physical printer; automated PDF checks cannot verify printer-specific behavior. Never commit private documents as test fixtures.

Existing project files must remain usable across updates. Preserve the historical fixtures in `tests/fixtures` unchanged and extend compatibility tests when the project format or supported content changes. Future format changes must include a tested migration or backward-compatible reader, and must not silently discard existing content. Automated fixtures cover representative projects, not every possible document, so test additional real-world scenarios with permission and without committing private files.

## Publishing release notes

For each user-visible release, add a new top entry to `CHANGELOG.md` using `## [version] - YYYY-MM-DD` followed by plain-language `- ` bullet points. Explain changes from the user's perspective, including anything that changes an existing workflow. Then run `npm version <version> --no-git-tag-version` and `npm run releases:build`, and commit the changelog, package files, generated `release-notes.js`, and updated `index.html` together. The test command checks that the version, asset URLs, and generated notes match the changelog. Infrastructure-only changes do not need a new release entry.
