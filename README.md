# OpenPublisher

A simple, private page-layout editor for making programs, scripts, and other printable documents. It runs locally in a modern browser; no account or installation is required.

## Get started

Open `index.html` in Microsoft Edge, Chrome, or another current browser. The sample program is ready to edit; choose **Start with a template** for a blank page or script.

- Double-click a text box to edit it. Select a box to move it, resize it, or format its contents.
- Use the left-hand tools to add text, images, shapes, and pages.
- Your current document is saved in browser storage when available. Use **Save** to download an `.openpublisher` backup; **Open** restores one.
- Use **Print / PDF** to print or to save a PDF from the browser's print dialog. Disable browser headers and footers for best results.
- Use **Feedback** to suggest a feature or report a problem on GitHub. Submitting requires a free GitHub account. Issues are public; do not include private documents or information.

When using the hosted app, refresh or reopen the website to get updates. Keep downloaded backups of your projects.

This is an early, focused editor, not a complete replacement for Microsoft Publisher. It currently uses US Letter portrait pages and does not import Publisher `.pub` files. Browser storage can be cleared or fill up, so save project files regularly. Images are embedded in project files and can make them large.

## Contributing and testing

The app itself has no installation or build step. To run the regression suite, install Node.js 22 or newer and run:

```text
npm ci
npm run test:install
npm test
```

The Playwright tests use a local-only web server, Chromium, and synthetic project data. They cover editing, autosave, project compatibility, invalid files, feedback, and multi-page PDF output; they also check that the app opens directly as a local file. GitHub Actions runs the suite for pull requests and changes to `main`.

Before merging, review the change and check the passing browser tests. For changes affecting layout or printing, also check a representative document and a physical printer; automated PDF checks cannot verify printer-specific behavior. Never commit private documents as test fixtures.
