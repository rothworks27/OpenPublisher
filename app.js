(() => {
  "use strict";

  const PAGE_SIZES = {
    letter: { label: "US Letter", width: 8.5 * 96, height: 11 * 96, printWidth: "8.5in", printHeight: "11in" },
    a4: { label: "A4", width: 210 * 96 / 25.4, height: 297 * 96 / 25.4, printWidth: "210mm", printHeight: "297mm" }
  };
  const DEFAULT_SETUP = { size: "letter", orientation: "portrait" };
  const ELEMENT_BOUND = PAGE_SIZES.a4.height * 2;
  const STORAGE_KEY = "openpublisher.document.v1";
  const TAB_STORAGE_KEY = "openpublisher.tab-document.v1";
  const LARGE_PROJECT_SIZE = 50 * 1024 * 1024;
  const CLIPBOARD_PREFIX = "OpenPublisher objects v1:\n";
  const CLIPBOARD_LIMIT = 50 * 1024 * 1024;
  const HISTORY_LIMIT = 50;
  const HISTORY_BYTES = 32 * 1024 * 1024;
  const $ = (selector) => document.querySelector(selector);
  const uid = () => `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const isHexColor = value => typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
  function colorInputValue(value, fallback = "#dce9dc") {
    if (!isHexColor(value)) return fallback;
    return value.length === 4 ? `#${[...value.slice(1)].map(char => char + char).join("")}` : value;
  }
  const text = (html, x, y, w, h, extra = {}) => ({
    id: uid(), type: "text", x, y, w, h, html, font: "Georgia", size: 20,
    color: "#354b3c", align: "left", ...extra
  });
  const shape = (x, y, w, h, color, extra = {}) => ({ id: uid(), type: "shape", x, y, w, h, color, ...extra });
  const page = (elements = []) => ({ id: uid(), elements });

  function makeDocument(template) {
    if (template === "blank") return { name: "Untitled publication", pages: [page()] };
    if (template === "trifold") {
      return {
        name: "Sunday trifold program",
        pageSetup: { size: "letter", orientation: "landscape", trifold: true },
        pages: [
          page([
            text("THIS WEEK", 30, 95, 288, 45, { font: "Arial", size: 20, color: "#68856d" }),
            text("Add announcements and upcoming events here.", 30, 160, 288, 500, { size: 20 }),
            text("STAY CONNECTED", 378, 95, 294, 45, { font: "Arial", size: 20, color: "#68856d" }),
            text("Add contact information or a closing message here.", 378, 160, 294, 500, { size: 20 }),
            text("Sunday<br>gathering", 732, 170, 294, 160, { size: 48, align: "center" }),
            text("Service date and time", 732, 390, 294, 90, { size: 22, color: "#68856d", align: "center" })
          ]),
          page([
            text("WELCOME", 30, 95, 288, 45, { font: "Arial", size: 20, color: "#68856d" }),
            text("Add your welcome and opening items here.", 30, 160, 288, 500, { size: 20 }),
            text("ORDER OF SERVICE", 378, 95, 294, 45, { font: "Arial", size: 20, color: "#68856d" }),
            text("Add the order of service here.", 378, 160, 294, 500, { size: 20 }),
            text("NOTES", 732, 95, 294, 45, { font: "Arial", size: 20, color: "#68856d" }),
            text("Add readings, notes, or additional program details here.", 732, 160, 294, 500, { size: 20 })
          ])
        ]
      };
    }
    if (template === "script") {
      return { name: "A most mysterious evening", pages: [
        page([
          shape(54, 54, 708, 948, "#faf8f3"),
          shape(84, 84, 648, 888, "transparent", { border: "#b9a895" }),
          text("THE STORY BEGINS", 130, 212, 556, 30, { font: "Arial", size: 13, color: "#927c67", align: "center" }),
          text("A most<br>mysterious<br>evening", 130, 310, 556, 200, { size: 56, color: "#594b40", align: "center" }),
          shape(370, 565, 76, 2, "#b9a895"),
          text("A SCRIPT", 180, 600, 456, 30, { font: "Arial", size: 13, color: "#927c67", align: "center" }),
          text("Written by you", 180, 840, 456, 40, { size: 18, color: "#927c67", align: "center" })
        ]),
        page([
          text("ACT ONE", 74, 74, 668, 36, { font: "Arial", size: 14, color: "#927c67" }),
          text("The scene is set", 74, 125, 668, 60, { size: 32, color: "#594b40" }),
          shape(74, 199, 668, 2, "#ded4c7"),
          text("<b>NARRATOR</b><br>It was an evening like any other... or so it seemed.<br><br><b>CHARACTER</b><br>Is everyone here? Then let us begin.", 74, 245, 668, 600, { size: 20, color: "#554d47" })
        ])
      ] };
    }
    return { name: "Sunday gathering", pages: [page([
      shape(44, 44, 728, 968, "#f7f8f1"),
      shape(69, 69, 678, 918, "transparent", { border: "#cbd8c5" }),
      text("✦", 358, 128, 100, 45, { size: 28, color: "#92a989", align: "center" }),
      text("A TIME TO COME TOGETHER", 140, 215, 536, 28, { font: "Arial", size: 12, color: "#7c967d", align: "center" }),
      text("Sunday<br>gathering", 115, 274, 586, 155, { size: 58, color: "#3d5945", align: "center" }),
      shape(372, 465, 72, 2, "#a9bda4"),
      text("A moment for faith, fellowship,<br>and being together.", 160, 500, 496, 76, { size: 21, color: "#7c8e79", align: "center" }),
      text("ORDER OF SERVICE", 170, 660, 476, 30, { font: "Arial", size: 12, color: "#78917a", align: "center" }),
      text("Welcome &amp; opening prayer<br>Hymn and scripture<br>Message<br>Closing blessing", 150, 706, 516, 150, { size: 19, color: "#526b55", align: "center" }),
      text("ALL ARE WELCOME", 180, 927, 456, 24, { font: "Arial", size: 11, color: "#96aa91", align: "center" })
    ])] };
  }

  let doc;
  let currentPage = 0;
  let selectedId = null;
  let selectedIds = new Set();
  let multiSelectMode = false;
  let editingId = null;
  let zoom = 1;
  let fitMode = true;
  let savedRange = null;
  let saveTimer;
  let toastTimer;
  let storageAvailable = true;
  let tabStorageAvailable = true;
  let protectStoredDocument = false;
  let undoStack = [];
  let redoStack = [];
  let coalescing = null;
  let applyingFormat = false;
  let pendingPrint = null;
  let localClipboard = null;

  function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
  }

  function initializeReleaseNotes() {
    const releases = window.OPENPUBLISHER_RELEASES;
    if (!Array.isArray(releases) || !releases.length) {
      $("#show-updates").hidden = true;
      return;
    }

    const list = $("#release-list");
    for (const release of releases) {
      const section = document.createElement("section");
      section.className = "release-entry";
      const heading = document.createElement("h3");
      heading.textContent = `Version ${release.version}`;
      const date = document.createElement("time");
      date.dateTime = release.date;
      date.textContent = release.date;
      const changes = document.createElement("ul");
      for (const change of release.changes) {
        const item = document.createElement("li");
        item.textContent = change;
        changes.append(item);
      }
      section.append(heading, date, changes);
      list.append(section);
    }

    const key = "openpublisher.lastSeenVersion";
    const version = releases[0].version;
    const notice = $("#release-notice");
    const storedVersion = storage => {
      try { return window[storage].getItem(key); } catch { return null; }
    };
    $("#latest-release-version").textContent = `(${version})`;
    notice.hidden = storedVersion("localStorage") === version || storedVersion("sessionStorage") === version;
    const markSeen = () => {
      notice.hidden = true;
      for (const storage of ["localStorage", "sessionStorage"]) {
        try { window[storage].setItem(key, version); } catch {}
      }
    };
    const show = () => {
      $("#release-dialog").showModal();
      markSeen();
    };
    $("#show-updates").addEventListener("click", show);
    $("#view-release-notice").addEventListener("click", show);
    $("#dismiss-release-notice").addEventListener("click", markSeen);
  }

  function cleanHTML(html) {
    const root = document.createElement("div");
    root.innerHTML = html;
    const allowed = new Set(["B", "STRONG", "I", "EM", "U", "S", "BR", "DIV", "P", "SPAN", "FONT"]);
    function clean(node) {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE) continue;
        if (child.nodeType !== Node.ELEMENT_NODE) { child.remove(); continue; }
        if (!allowed.has(child.tagName)) {
          if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "SVG", "MATH"].includes(child.tagName)) child.remove();
          else { clean(child); child.replaceWith(...child.childNodes); }
          continue;
        }
        const style = child.getAttribute("style") || "";
        const color = child.getAttribute("color");
        const face = child.getAttribute("face");
        const size = child.getAttribute("size");
        for (const attribute of [...child.attributes]) child.removeAttribute(attribute.name);
        const probe = document.createElement("span");
        probe.style.cssText = style;
        for (const property of ["color", "font-family", "font-size", "font-weight", "font-style", "text-decoration", "text-align"]) {
          if (probe.style.getPropertyValue(property) && !/url|expression|var\(/i.test(probe.style.getPropertyValue(property))) {
            child.style.setProperty(property, probe.style.getPropertyValue(property));
          }
        }
        if (child.tagName === "FONT") {
          if (color && /^#[\da-f]{3,8}$/i.test(color)) child.setAttribute("color", color);
          if (face && /^[\w ,'-]{1,60}$/.test(face)) child.setAttribute("face", face);
          if (size && /^[1-7]$/.test(size)) child.setAttribute("size", size);
        }
        clean(child);
      }
    }
    clean(root);
    return root.innerHTML;
  }

  function validateDocument(input) {
    if (!input || typeof input.name !== "string" || !Array.isArray(input.pages) || input.pages.length < 1 || input.pages.length > 100) throw new Error("Invalid project");
    const setup = input.pageSetup === undefined ? DEFAULT_SETUP : input.pageSetup;
    if (!setup || !Object.hasOwn(PAGE_SIZES, setup.size) || !["portrait", "landscape"].includes(setup.orientation) ||
        (setup.trifold !== undefined && typeof setup.trifold !== "boolean")) throw new Error("Invalid page setup");
    const fonts = ["Georgia", "Arial", "Verdana", "Times New Roman", "Trebuchet MS", "Courier New"];
    const color = (value, fallback) => typeof value === "string" && (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value) || value === "transparent") ? value : fallback;
    return {
      name: input.name.slice(0, 120),
      pageSetup: { size: setup.size, orientation: setup.orientation, ...(setup.trifold ? { trifold: true } : {}) },
      pages: input.pages.map((p) => {
        if (!p || !Array.isArray(p.elements) || p.elements.length > 500) throw new Error("Invalid page");
        return page(p.elements.map((e) => {
          if (!e || !["text", "shape", "image"].includes(e.type) || !["x", "y", "w", "h"].every((key) => Number.isFinite(e[key]))) throw new Error("Invalid element");
          const item = { id: uid(), type: e.type, x: clamp(e.x, -ELEMENT_BOUND, ELEMENT_BOUND), y: clamp(e.y, -ELEMENT_BOUND, ELEMENT_BOUND), w: clamp(e.w, 10, ELEMENT_BOUND), h: clamp(e.h, 10, ELEMENT_BOUND) };
          if (e.type === "text") {
            if (typeof e.html !== "string" || e.html.length > 1000000) throw new Error("Invalid text");
            Object.assign(item, { html: cleanHTML(e.html), font: fonts.includes(e.font) ? e.font : "Georgia", size: clamp(Number(e.size) || 20, 8, 120), color: color(e.color, "#354b3c"), align: ["left", "center", "right"].includes(e.align) ? e.align : "left" });
          } else if (e.type === "shape") {
            item.color = color(e.color, "#dce9dc");
            if (e.border) item.border = color(e.border, "#a9bda4");
            if (e.gradient !== undefined) {
              if (!e.gradient || !isHexColor(e.gradient.color) || !Number.isFinite(e.gradient.angle) || e.gradient.angle < 0 || e.gradient.angle > 360) throw new Error("Invalid gradient");
              item.gradient = { color: e.gradient.color, angle: e.gradient.angle };
            }
            if (e.shadow !== undefined) {
              const s = e.shadow;
              if (!s || !isHexColor(s.color) || !Number.isFinite(s.opacity) || s.opacity < 0 || s.opacity > 100 ||
                  !Number.isFinite(s.x) || s.x < -50 || s.x > 50 || !Number.isFinite(s.y) || s.y < -50 || s.y > 50 ||
                  !Number.isFinite(s.blur) || s.blur < 0 || s.blur > 50) throw new Error("Invalid shadow");
              item.shadow = { color: s.color, opacity: s.opacity, x: s.x, y: s.y, blur: s.blur };
            }
          } else {
            if (typeof e.src !== "string" || !/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\r\n]+$/i.test(e.src) || e.src.length > 15000000) throw new Error("Invalid image");
            item.src = e.src;
          }
          return item;
        }));
      })
    };
  }

  function saveLocal() {
    clearTimeout(saveTimer);
    if (protectStoredDocument) return;
    const wasFullyAvailable = storageAvailable && tabStorageAvailable;
    let value;
    try {
      value = JSON.stringify(doc);
    } catch {
      storageAvailable = tabStorageAvailable = false;
      $("#save-status").textContent = storageStatus();
      if (wasFullyAvailable) notify("Browser recovery is limited. Download a backup.");
      return;
    }
    try {
      sessionStorage.setItem(TAB_STORAGE_KEY, value);
      tabStorageAvailable = true;
    } catch {
      tabStorageAvailable = false;
    }
    try {
      localStorage.setItem(STORAGE_KEY, value);
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    if (tabStorageAvailable && storageAvailable) $("#save-status").innerHTML = '<svg><use href="#i-check"></use></svg> Saved in this tab';
    else $("#save-status").textContent = storageStatus();
    if (wasFullyAvailable && (!tabStorageAvailable || !storageAvailable)) notify("Browser recovery is limited. Download a backup.");
  }
  function storageStatus() {
    if (!tabStorageAvailable) return "Not saved in this tab — download a backup";
    if (!storageAvailable) return "Saved in this tab only — download a backup";
    return "Saved in this tab";
  }
  function changed() {
    protectStoredDocument = false;
    $("#save-status").textContent = storageAvailable && tabStorageAvailable ? "Saving..." : storageStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveLocal, 350);
  }
  function current() { return doc.pages[currentPage]; }
  function selected() { return selectedIds.size === 1 ? current().elements.find((item) => item.id === selectedId) : null; }
  function setSelection(ids) {
    selectedIds = new Set(ids);
    selectedId = [...selectedIds].pop() || null;
  }
  function selectionItems() {
    return current().elements.filter(item => selectedIds.has(item.id));
  }
  function pageDimensions(setup = doc.pageSetup || DEFAULT_SETUP) {
    const size = PAGE_SIZES[setup.size];
    return setup.orientation === "landscape"
      ? { width: size.height, height: size.width, printWidth: size.printHeight, printHeight: size.printWidth }
      : { width: size.width, height: size.height, printWidth: size.printWidth, printHeight: size.printHeight };
  }

  function historyFocus() {
    return { page: current(), selectedIds: [...selectedIds] };
  }
  function historyItemCost(item) {
    return 2 * ((item.html || "").length + (item.src || "").length);
  }
  function historyCost(action) {
    if (action.kind === "properties") {
      return 2 * [...Object.values(action.before), ...Object.values(action.after)]
        .reduce((sum, value) => sum + (typeof value === "string" ? value.length : 0), 0);
    }
    if (action.kind === "name") return 2 * (action.before.length + action.after.length);
    if (action.kind === "setup") return 0;
    if (action.kind === "batch-properties") return action.entries.length * 64;
    if (action.kind === "add-items" || action.kind === "remove-items") {
      return action.entries.reduce((sum, entry) => sum + historyItemCost(entry.item), 0);
    }
    if (action.item) return historyItemCost(action.item);
    return action.page.elements.reduce((sum, item) => sum + historyItemCost(item), 0);
  }
  function updateHistoryButtons() {
    $("#undo").disabled = undoStack.length === 0;
    $("#redo").disabled = redoStack.length === 0;
  }
  function resetHistory() {
    undoStack = [];
    redoStack = [];
    coalescing = null;
    updateHistoryButtons();
  }
  function recordHistory(action, group = null) {
    const now = Date.now();
    const previous = undoStack[undoStack.length - 1];
    if (group && coalescing === previous && previous.group === group &&
        previous.kind === action.kind && previous.item === action.item &&
        previous.page === action.page && now - previous.time < 1000 && !redoStack.length) {
      previous.after = action.after;
      previous.afterFocus = action.afterFocus;
      previous.time = now;
    } else {
      action.group = group;
      action.time = now;
      undoStack.push(action);
      coalescing = group ? action : null;
    }
    redoStack = [];
    let bytes = undoStack.reduce((sum, entry) => sum + historyCost(entry), 0);
    while (undoStack.length > 1 && (undoStack.length > HISTORY_LIMIT || bytes > HISTORY_BYTES)) {
      bytes -= historyCost(undoStack.shift());
    }
    updateHistoryButtons();
  }
  function recordProperties(page, item, before, after, group = null) {
    if (Object.keys(before).every(key => before[key] === after[key])) return;
    const focus = historyFocus();
    recordHistory({ kind: "properties", page, item, before, after, beforeFocus: focus, afterFocus: focus }, group);
  }
  function textProperties(item) {
    return { html: item.html, font: item.font, size: item.size, color: item.color, align: item.align };
  }
  function inputGroup(event) {
    return ["insertText", "insertCompositionText", "deleteContentBackward", "deleteContentForward"].includes(event.inputType)
      ? event.inputType : null;
  }
  function applyHistory(direction) {
    const source = direction === "undo" ? undoStack : redoStack;
    if (!source.length) return;
    const activeElement = document.activeElement;
    const wasEditing = activeElement && activeElement.closest("#page .editing .element-text") ? editingId : null;
    const wasNaming = document.activeElement === $("#document-name");
    endEditing();
    coalescing = null;
    const action = source.pop();
    const undoing = direction === "undo";
    if (action.kind === "properties") {
      Object.assign(action.item, undoing ? action.before : action.after);
    } else if (action.kind === "batch-properties") {
      if (action.entries.some(entry => !action.page.elements.includes(entry.item))) {
        source.push(action);
        notify(`Could not ${direction} this change.`);
        return;
      }
      action.entries.forEach(entry => Object.assign(entry.item, undoing ? entry.before : entry.after));
    } else if (action.kind === "add-items" || action.kind === "remove-items") {
      const insert = (action.kind === "add-items") !== undoing;
      if (action.entries.some(entry => action.page.elements.includes(entry.item) === insert)) {
        source.push(action);
        notify(`Could not ${direction} this change.`);
        return;
      }
      if (insert) {
        action.entries.forEach(entry => action.page.elements.splice(entry.index, 0, entry.item));
      } else {
        [...action.entries].reverse().forEach(entry => action.page.elements.splice(action.page.elements.indexOf(entry.item), 1));
      }
    } else if (action.kind === "name") {
      doc.name = undoing ? action.before : action.after;
    } else if (action.kind === "setup") {
      doc.pageSetup = { ...(undoing ? action.before : action.after) };
    } else if (action.kind === "reorder-item") {
      const index = action.page.elements.indexOf(action.item);
      if (index === -1) {
        source.push(action);
        notify(`Could not ${direction} this change.`);
        return;
      }
      action.page.elements.splice(index, 1);
      action.page.elements.splice(undoing ? action.beforeIndex : action.afterIndex, 0, action.item);
    } else if (action.kind === "add-item" || action.kind === "remove-item") {
      const insert = (action.kind === "add-item") !== undoing;
      const index = action.page.elements.indexOf(action.item);
      if ((insert && index !== -1) || (!insert && index === -1)) {
        source.push(action);
        notify(`Could not ${direction} this change.`);
        return;
      }
      if (insert) action.page.elements.splice(action.index, 0, action.item);
      else action.page.elements.splice(index, 1);
    } else {
      const insert = (action.kind === "add-page") !== undoing;
      const index = doc.pages.indexOf(action.page);
      if ((insert && index !== -1) || (!insert && index === -1)) {
        source.push(action);
        notify(`Could not ${direction} this change.`);
        return;
      }
      if (insert) doc.pages.splice(action.index, 0, action.page);
      else doc.pages.splice(index, 1);
    }
    (undoing ? redoStack : undoStack).push(action);
    const focus = undoing ? action.beforeFocus : action.afterFocus;
    const pageIndex = doc.pages.indexOf(focus.page);
    currentPage = pageIndex >= 0 ? pageIndex : 0;
    setSelection(focus.selectedIds.filter(id => current().elements.some(item => item.id === id)));
    editingId = wasEditing && wasEditing === selectedId && selected() && selected().type === "text" ? selectedId : null;
    savedRange = null;
    render();
    if (editingId) {
      const content = $("#page .editing .element-text");
      content.focus();
      const range = document.createRange();
      range.selectNodeContents(content);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    } else if (wasNaming && action.kind === "name") {
      const name = $("#document-name");
      name.focus();
      name.setSelectionRange(name.value.length, name.value.length);
    }
    updateHistoryButtons();
    changed();
  }

  function paintShape(element, item) {
    element.style.backgroundColor = item.color;
    element.style.backgroundImage = item.gradient
      ? `linear-gradient(${item.gradient.angle}deg, ${item.color}, ${item.gradient.color})` : "none";
    if (item.shadow) {
      const hex = colorInputValue(item.shadow.color, "#000000");
      const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
      element.style.boxShadow = `${item.shadow.x}px ${item.shadow.y}px ${item.shadow.blur}px rgba(${rgb.join(", ")}, ${item.shadow.opacity / 100})`;
    } else element.style.boxShadow = "none";
  }
  function elementNode(item, interactive = false) {
    const el = document.createElement("div");
    el.className = "element";
    el.style.cssText = `left:${item.x}px;top:${item.y}px;width:${item.w}px;height:${item.h}px;`;
    if (item.type === "text") {
      const content = document.createElement("div");
      content.className = "element-text";
      content.style.fontFamily = item.font;
      content.style.fontSize = `${item.size}px`;
      content.style.color = item.color;
      content.style.textAlign = item.align;
      content.innerHTML = item.html;
      el.append(content);
    } else if (item.type === "shape") {
      paintShape(el, item);
      if (item.border) el.style.border = `1px solid ${item.border}`;
    } else {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = "";
      el.append(img);
    }
    if (interactive) {
      el.dataset.id = item.id;
      el.setAttribute("aria-label", item.type === "text" ? "Text box" : item.type === "image" ? "Image" : "Shape");
      if (selectedIds.has(item.id)) {
        el.classList.add("selected");
        if (selectedIds.size === 1) {
          const handle = document.createElement("span");
          handle.className = "resize-handle";
          handle.title = "Drag to resize";
          el.append(handle);
        }
      }
      if (item.id === editingId && item.type === "text") {
        el.classList.add("editing");
        el.firstChild.contentEditable = "true";
        el.firstChild.setAttribute("aria-label", "Edit text");
      }
    }
    return el;
  }

  function textOverflows(content) {
    return content.scrollHeight > content.clientHeight || content.scrollWidth > content.clientWidth;
  }
  function updateOverflowIndicator(element) {
    const content = element.querySelector(".element-text");
    if (!content) return;
    const overflowing = textOverflows(content);
    let indicator = element.querySelector(".overflow-indicator");
    if (overflowing && !indicator) {
      indicator = document.createElement("span");
      indicator.className = "overflow-indicator";
      indicator.textContent = "Text doesn't fit";
      indicator.setAttribute("aria-hidden", "true");
      element.append(indicator);
    } else if (!overflowing && indicator) {
      indicator.remove();
    }
    element.setAttribute("aria-label", overflowing ? "Text box: some text does not fit" : "Text box");
  }
  function findOverflowingText() {
    const container = document.createElement("div");
    container.className = "overflow-measurement";
    container.setAttribute("aria-hidden", "true");
    const fragment = document.createDocumentFragment();
    const entries = [];
    doc.pages.forEach((publicationPage, pageIndex) => {
      let textBoxNumber = 0;
      for (const item of publicationPage.elements) {
        if (item.type !== "text") continue;
        textBoxNumber++;
        const element = elementNode(item);
        fragment.append(element);
        entries.push({ pageIndex, textBoxNumber, id: item.id, element });
      }
    });
    container.append(fragment);
    document.body.append(container);
    try {
      return entries.filter(entry => textOverflows(entry.element.firstElementChild));
    } finally {
      container.remove();
    }
  }
  function renderPage() {
    const container = $("#page");
    container.replaceChildren(...current().elements.map((item) => elementNode(item, true)));
    container.querySelectorAll(".element").forEach(updateOverflowIndicator);
    const showGuides = Boolean((doc.pageSetup || DEFAULT_SETUP).trifold);
    if (showGuides) {
      const guides = document.createElement("div");
      // The shorter fold-in panel is on opposite sides of the two faces.
      guides.className = `trifold-guides${currentPage % 2 ? " inside" : ""}`;
      guides.setAttribute("aria-hidden", "true");
      guides.append(document.createElement("span"), document.createElement("span"));
      container.append(guides);
    }
    const info = $("#trifold-info");
    info.hidden = !showGuides;
    info.textContent = currentPage === 0
      ? "Outside: fold-in flap | back | front cover. Guides do not print."
      : currentPage === 1
        ? "Inside: left | center | right. Guides do not print."
        : "Trifold fold guides do not print.";
    $("#page-label").textContent = `PAGE ${currentPage + 1}`;
    $("#page-position").textContent = `Page ${currentPage + 1} of ${doc.pages.length}`;
    updateToolbar();
  }
  function renderThumbnails() {
    const list = $("#page-list");
    const dimensions = pageDimensions();
    const scale = Math.min(79 / dimensions.width, 102 / dimensions.height);
    list.replaceChildren();
    doc.pages.forEach((p, index) => {
      const row = document.createElement("div");
      row.className = `page-item${index === currentPage ? " selected" : ""}`;
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      row.setAttribute("aria-label", `Go to page ${index + 1}`);
      const number = document.createElement("span");
      number.className = "page-number";
      number.textContent = index + 1;
      const thumb = document.createElement("div");
      thumb.className = "thumbnail";
      thumb.style.width = `${dimensions.width * scale}px`;
      thumb.style.height = `${dimensions.height * scale}px`;
      const content = document.createElement("div");
      content.className = "thumbnail-content";
      content.style.width = `${dimensions.width}px`;
      content.style.height = `${dimensions.height}px`;
      content.style.transform = `scale(${scale})`;
      content.append(...p.elements.map((item) => elementNode(item)));
      thumb.append(content);
      const details = document.createElement("div");
      details.className = "page-item-details";
      details.innerHTML = `<strong>Page ${index + 1}</strong>${PAGE_SIZES[(doc.pageSetup || DEFAULT_SETUP).size].label}`;
      if (doc.pages.length > 1) {
        const remove = document.createElement("button");
        remove.className = "page-delete";
        remove.textContent = "Remove";
        remove.addEventListener("click", (event) => {
          event.stopPropagation();
          if (!confirm(`Remove page ${index + 1}?`)) return;
          endEditing();
          const beforeFocus = historyFocus();
          const removedPage = doc.pages[index];
          doc.pages.splice(index, 1);
          if (currentPage > index) currentPage--;
          else if (currentPage >= doc.pages.length) currentPage = doc.pages.length - 1;
          setSelection([]); editingId = null;
          recordHistory({ kind: "remove-page", page: removedPage, index, beforeFocus, afterFocus: historyFocus() });
          changed(); render();
        });
        details.append(document.createElement("br"), remove);
      }
      const select = () => { endEditing(); currentPage = index; setSelection([]); editingId = null; savedRange = null; render(); };
      row.addEventListener("click", select);
      row.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(); } });
      row.append(number, thumb, details);
      list.append(row);
    });
    $("#page-count").textContent = doc.pages.length;
    renderLayers();
  }
  function renderLayers() {
    const list = $("#layer-list");
    const items = current().elements;
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("span");
      empty.className = "layer-empty";
      empty.textContent = "No objects on this page.";
      list.append(empty);
    }
    [...items].reverse().forEach((item, index) => {
      const button = document.createElement("button");
      button.className = "layer-item";
      button.dataset.id = item.id;
      let label = item.type === "text" ? "Text" : item.type === "image" ? "Image" : "Shape";
      if (item.type === "text") {
        const content = document.createElement("div");
        content.innerHTML = item.html;
        const preview = content.textContent.replace(/\s+/g, " ").trim();
        if (preview) label += `: ${preview.slice(0, 60)}`;
      }
      button.textContent = `${items.length - index}. ${label}`;
      button.title = button.textContent;
      button.addEventListener("click", event => selectItem(item.id, multiSelectMode || event.shiftKey || event.ctrlKey || event.metaKey));
      list.append(button);
    });
    updateLayers();
  }
  function updateLayers() {
    const items = current().elements;
    const index = selectedIds.size === 1 ? items.findIndex(item => item.id === selectedId) : -1;
    for (const button of $("#layer-list").querySelectorAll(".layer-item")) {
      button.setAttribute("aria-pressed", String(selectedIds.has(button.dataset.id)));
    }
    $("#multi-select-mode").setAttribute("aria-pressed", String(multiSelectMode));
    $("#select-all-objects").disabled = items.length === 0;
    $("#clear-object-selection").disabled = selectedIds.size === 0;
    $("#copy-objects").disabled = $("#cut-objects").disabled = selectedIds.size === 0;
    $("#bring-front").disabled = $("#bring-forward").disabled = index < 0 || index === items.length - 1;
    $("#send-backward").disabled = $("#send-back").disabled = index <= 0;
    $("#edit-layer").disabled = index < 0 || items[index].type !== "text";
  }
  function reorderSelected(destination) {
    const item = selected();
    if (!item) return;
    endEditing();
    const publicationPage = current();
    const beforeIndex = publicationPage.elements.indexOf(item);
    const afterIndex = destination === "front" ? publicationPage.elements.length - 1
      : destination === "back" ? 0
      : destination === "forward" ? Math.min(beforeIndex + 1, publicationPage.elements.length - 1)
      : Math.max(beforeIndex - 1, 0);
    if (beforeIndex === afterIndex) return;
    const focus = historyFocus();
    publicationPage.elements.splice(beforeIndex, 1);
    publicationPage.elements.splice(afterIndex, 0, item);
    recordHistory({ kind: "reorder-item", page: publicationPage, item, beforeIndex, afterIndex, beforeFocus: focus, afterFocus: focus });
    changed(); renderPage(); renderThumbnails();
  }
  function updateToolbar() {
    const item = selected();
    const isText = item && item.type === "text";
    $("#selection-hint").textContent = selectedIds.size > 1 ? `${selectedIds.size} objects selected` : item ? (isText ? "Double-click to edit text" : `${item.type === "image" ? "Image" : "Shape"} selected`) : "Select an element to edit";
    for (const control of document.querySelectorAll("#font-family, #font-size, [data-command], [data-align]")) control.disabled = !isText;
    $("#text-color").disabled = !item || item.type === "image";
    $("#duplicate-object").disabled = selectedIds.size === 0;
    $("#delete-object").disabled = selectedIds.size === 0;
    for (const [selector, verb] of [["#duplicate-object", "Duplicate"], ["#delete-object", "Delete"]]) {
      const label = `${verb} selected ${selectedIds.size > 1 ? "objects" : "element"}`;
      $(selector).title = label;
      $(selector).setAttribute("aria-label", label);
    }
    $("#show-shape-style").hidden = !item || item.type !== "shape";
    $("#show-shape-style").disabled = !item || item.type !== "shape";
    updateLayers();
    if (isText) {
      $("#font-family").value = item.font;
      $("#font-size").value = item.size;
      $("#text-color").value = item.color === "transparent" ? "#354b3c" : item.color;
      $(".color-control").style.setProperty("--text-color", item.color);
    } else if (item && item.type === "shape") {
      $("#text-color").value = colorInputValue(item.color, "#ffffff");
      $(".color-control").style.setProperty("--text-color", item.color);
    }
  }
  function updateZoom() {
    const { width, height } = pageDimensions();
    if (fitMode) zoom = clamp(($("#canvas-area").clientWidth - 96) / width, .3, 1);
    $("#page").style.transform = `scale(${zoom})`;
    $("#page-wrap").style.width = `${width * zoom}px`;
    $("#page-wrap").style.height = `${height * zoom}px`;
    $(".page-meta").style.width = `min(100%, ${width * zoom}px)`;
    $("#trifold-info").style.width = `min(100%, ${width * zoom}px)`;
    $(".canvas-footer").style.width = `min(100%, ${width * zoom}px)`;
    $("#zoom-label").textContent = `${Math.round(zoom * 100)}%`;
  }
  function render() {
    const setup = doc.pageSetup || DEFAULT_SETUP;
    const { width, height, printWidth, printHeight } = pageDimensions(setup);
    document.documentElement.style.setProperty("--page-width", `${width}px`);
    document.documentElement.style.setProperty("--page-height", `${height}px`);
    $("#print-page-size").textContent = `@page { size: ${printWidth} ${printHeight}; margin: 0; }`;
    $("#page-setup-label").textContent = `${PAGE_SIZES[setup.size].label} · ${setup.orientation}`;
    $("#document-name").value = doc.name;
    renderPage(); renderThumbnails(); updateZoom();
  }
  function placeNewElement(item) {
    const { width, height } = pageDimensions();
    const maxX = Math.max(0, width - item.w);
    const maxY = Math.max(0, height - item.h);
    const preferredX = clamp(item.x, 0, maxX);
    const preferredY = clamp(item.y, 0, maxY);
    const obstacles = current().elements.filter(existing =>
      existing.type !== "shape" || (existing.color !== "transparent" && existing.w * existing.h < width * height / 2)
    );
    const xs = new Set([preferredX, 0, maxX]);
    const ys = new Set([preferredY, 0, maxY]);
    const folds = (doc.pageSetup || DEFAULT_SETUP).trifold
      ? [width / 3 + (currentPage % 2 ? 2 : -4), width * 2 / 3 + (currentPage % 2 ? 4 : -2)] : [];
    if (folds.length) {
      const smallestPanel = Math.min(folds[0], folds[1] - folds[0], width - folds[1]);
      if (item.w <= smallestPanel) folds.forEach(fold => { xs.add(fold); xs.add(fold - item.w); });
      else folds.length = 0;
    }
    for (let x = 0; x < maxX; x += 24) xs.add(x);
    for (let y = 0; y < maxY; y += 24) ys.add(y);
    let best = { x: preferredX, y: preferredY, overlap: Infinity, distance: Infinity };
    for (const y of ys) for (const x of xs) {
      if (x < 0 || x > maxX || folds.some(fold => x < fold && x + item.w > fold)) continue;
      let overlap = 0;
      for (const existing of obstacles) {
        overlap += Math.max(0, Math.min(x + item.w, existing.x + existing.w) - Math.max(x, existing.x)) *
          Math.max(0, Math.min(y + item.h, existing.y + existing.h) - Math.max(y, existing.y));
        if (overlap > best.overlap) break;
      }
      const distance = (x - preferredX) ** 2 + (y - preferredY) ** 2;
      if (overlap < best.overlap || (overlap === best.overlap && distance < best.distance)) best = { x, y, overlap, distance };
    }
    item.x = best.x; item.y = best.y;
    return best.overlap > 0;
  }
  function addElement(item) {
    endEditing();
    const crowded = placeNewElement(item);
    const publicationPage = current();
    const beforeFocus = historyFocus();
    const index = publicationPage.elements.length;
    publicationPage.elements.push(item);
    setSelection([item.id]); editingId = null; savedRange = null;
    recordHistory({ kind: "add-item", page: publicationPage, item, index, beforeFocus, afterFocus: historyFocus() });
    changed(); renderPage(); renderThumbnails();
    $("#page").querySelector(`[data-id="${item.id}"]`).scrollIntoView({ block: "nearest", inline: "nearest" });
    if (crowded) notify("The page is crowded. Move the new object if it covers something.");
  }
  function endEditing() {
    coalescing = null;
    if (!editingId) return;
    const item = selected();
    const content = $("#page .editing .element-text");
    if (item && content) item.html = cleanHTML(content.innerHTML);
    editingId = null; savedRange = null;
  }
  function selectItem(id, toggle = false) {
    endEditing();
    if (toggle) {
      const ids = new Set(selectedIds);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      setSelection(ids);
    } else setSelection([id]);
    renderPage();
  }
  function beginEditing(item, el, selectAll = false) {
    editingId = item.id;
    el.classList.add("editing");
    const content = el.querySelector(".element-text");
    content.contentEditable = "true";
    content.setAttribute("aria-label", "Edit text");
    content.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(content);
    if (!selectAll) range.collapse(false);
    selection.removeAllRanges(); selection.addRange(range);
  }
  function addPage() {
    endEditing();
    const beforeFocus = historyFocus();
    const index = currentPage + 1;
    const newPage = page();
    doc.pages.splice(index, 0, newPage);
    currentPage++; setSelection([]);
    recordHistory({ kind: "add-page", page: newPage, index, beforeFocus, afterFocus: historyFocus() });
    changed(); render();
  }
  function removeSelected() {
    const items = selectionItems();
    if (!items.length) return;
    endEditing();
    const publicationPage = current();
    const beforeFocus = historyFocus();
    const entries = items.map(item => ({ item, index: publicationPage.elements.indexOf(item) }));
    entries.slice().reverse().forEach(entry => publicationPage.elements.splice(entry.index, 1));
    setSelection([]); editingId = null; savedRange = null;
    recordHistory({ kind: "remove-items", page: publicationPage, entries, beforeFocus, afterFocus: historyFocus() });
    changed(); renderPage(); renderThumbnails();
  }
  function duplicateSelected() {
    const items = selectionItems();
    if (!items.length) return;
    if (current().elements.length + items.length > 500) {
      notify("A page can have at most 500 objects.");
      return;
    }
    endEditing();
    const publicationPage = current();
    const beforeFocus = historyFocus();
    const { width, height } = pageDimensions();
    const dx = Math.max(0, Math.min(20, ...items.map(item => width - 20 - item.x)));
    const dy = Math.max(0, Math.min(20, ...items.map(item => height - 20 - item.y)));
    const entries = items.map((item, index) => ({
      item: { ...item, id: uid(), x: item.x + dx, y: item.y + dy },
      index: publicationPage.elements.length + index
    }));
    publicationPage.elements.push(...entries.map(entry => entry.item));
    setSelection(entries.map(entry => entry.item.id));
    recordHistory({ kind: "add-items", page: publicationPage, entries, beforeFocus, afterFocus: historyFocus() });
    changed(); renderPage(); renderThumbnails();
  }

  function clipboardText(items) {
    const value = CLIPBOARD_PREFIX + JSON.stringify({ version: 1, elements: items });
    if (value.length > CLIPBOARD_LIMIT) throw new Error("Clipboard content is too large.");
    return value;
  }
  function readClipboardItems(value) {
    if (typeof value !== "string" || !value.startsWith(CLIPBOARD_PREFIX) || value.length > CLIPBOARD_LIMIT) return null;
    try {
      const input = JSON.parse(value.slice(CLIPBOARD_PREFIX.length));
      if (input.version !== 1 || !Array.isArray(input.elements) || !input.elements.length) return null;
      return validateDocument({ name: "Clipboard", pages: [{ elements: input.elements }] }).pages[0].elements;
    } catch {
      return null;
    }
  }
  function pasteObjects(value, local = false) {
    const items = readClipboardItems(value);
    if (!items) { notify("The clipboard does not contain OpenPublisher objects."); return; }
    if (current().elements.length + items.length > 500) {
      notify("A page can have at most 500 objects.");
      return;
    }
    endEditing();
    const publicationPage = current();
    const beforeFocus = historyFocus();
    const { width, height } = pageDimensions();
    const dx = Math.max(0, Math.min(20, ...items.map(item => width - 20 - item.x)));
    const dy = Math.max(0, Math.min(20, ...items.map(item => height - 20 - item.y)));
    const entries = items.map((item, index) => ({
      item: { ...item, x: item.x + dx, y: item.y + dy },
      index: publicationPage.elements.length + index
    }));
    publicationPage.elements.push(...entries.map(entry => entry.item));
    setSelection(entries.map(entry => entry.item.id));
    recordHistory({ kind: "add-items", page: publicationPage, entries, beforeFocus, afterFocus: historyFocus() });
    localClipboard = value;
    changed(); renderPage(); renderThumbnails();
    notify(local ? "Pasted the in-app copy; system clipboard access is unavailable." : "Objects pasted.");
  }
  function clipboardTargetIsNative(event) {
    return Boolean(document.querySelector("dialog[open]") ||
      (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]")));
  }
  async function copyObjects(cut) {
    if (!selectedIds.size) return;
    endEditing(); renderPage();
    const publicationPage = current();
    let value;
    try { value = clipboardText(selectionItems()); }
    catch { notify("These objects are too large to copy."); return; }
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
    } catch {
      if (!cut) {
        localClipboard = value;
        notify("Copied inside OpenPublisher; system clipboard access is unavailable.");
      } else notify("Could not access the system clipboard. Nothing was cut.");
      return;
    }
    localClipboard = value;
    if (cut) {
      let unchanged = false;
      try { unchanged = current() === publicationPage && clipboardText(selectionItems()) === value; } catch {}
      if (!unchanged) {
        notify("Objects changed while copying. Nothing was cut.");
        return;
      }
      removeSelected();
      notify("Objects cut.");
    } else notify("Objects copied.");
  }
  async function pasteFromClipboard() {
    const publicationPage = current();
    let value;
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error("Clipboard unavailable");
      value = await navigator.clipboard.readText();
    } catch {
      if (current() !== publicationPage) { notify("The page changed. Nothing was pasted."); return; }
      if (localClipboard) pasteObjects(localClipboard, true);
      else notify("System clipboard access is unavailable. Copy objects in this tab first.");
      return;
    }
    if (current() !== publicationPage) { notify("The page changed. Nothing was pasted."); return; }
    pasteObjects(value);
  }
  for (const [type, cut] of [["copy", false], ["cut", true]]) {
    document.addEventListener(type, event => {
      if (clipboardTargetIsNative(event) || !selectedIds.size) return;
      let value;
      try { value = clipboardText(selectionItems()); }
      catch { event.preventDefault(); notify("These objects are too large to copy."); return; }
      try {
        if (!event.clipboardData) throw new Error("Clipboard unavailable");
        event.clipboardData.setData("text/plain", value);
        event.preventDefault();
        localClipboard = value;
        if (cut) removeSelected();
        notify(cut ? "Objects cut." : "Objects copied.");
      } catch {
        event.preventDefault();
        if (!cut) {
          localClipboard = value;
          notify("Copied inside OpenPublisher; system clipboard access is unavailable.");
        } else notify("Could not access the system clipboard. Nothing was cut.");
      }
    });
  }
  document.addEventListener("paste", event => {
    if (clipboardTargetIsNative(event)) return;
    event.preventDefault();
    if (event.clipboardData && event.clipboardData.types.length) {
      pasteObjects(event.clipboardData.getData("text/plain"));
    } else if (localClipboard) pasteObjects(localClipboard, true);
    else notify("System clipboard access is unavailable. Copy objects in this tab first.");
  });

  $("#page").addEventListener("pointerdown", (event) => {
    const el = event.target.closest(".element");
    if (event.button !== 0) return;
    if (!el) { endEditing(); setSelection([]); renderPage(); return; }
    const id = el.dataset.id;
    if (editingId === id && !event.target.classList.contains("resize-handle") && event.target.closest(".element-text")) {
      coalescing = null;
      return;
    }
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      event.preventDefault();
      selectItem(id, true);
      return;
    }
    const resize = event.target.classList.contains("resize-handle");
    if (!selectedIds.has(id)) selectItem(id);
    const items = selectionItems();
    if (!items.length) return;
    event.preventDefault();
    const startX = event.clientX, startY = event.clientY;
    const entries = items.map(item => ({ item, before: { x: item.x, y: item.y, w: item.w, h: item.h } }));
    const { width, height } = pageDimensions();
    const publicationPage = current();
    const focus = historyFocus();
    const active = $("#page").querySelector(`[data-id="${id}"]`);
    active.setPointerCapture(event.pointerId);
    const move = (e) => {
      let dx = (e.clientX - startX) / zoom, dy = (e.clientY - startY) / zoom;
      if (resize) {
        const { item, before } = entries[0];
        item.w = clamp(before.w + dx, 20, Math.max(20, width - item.x));
        item.h = clamp(before.h + dy, 20, Math.max(20, height - item.y));
      } else {
        dx = clamp(dx, Math.min(0, Math.max(...entries.map(entry => -entry.before.x))),
          Math.max(0, Math.min(...entries.map(entry => width - entry.before.w - entry.before.x))));
        dy = clamp(dy, Math.min(0, Math.max(...entries.map(entry => -entry.before.y))),
          Math.max(0, Math.min(...entries.map(entry => height - entry.before.h - entry.before.y))));
        entries.forEach(({ item, before }) => { item.x = before.x + dx; item.y = before.y + dy; });
      }
      entries.forEach(({ item }) => {
        const node = $("#page").querySelector(`[data-id="${item.id}"]`);
        Object.assign(node.style, { left: `${item.x}px`, top: `${item.y}px`, width: `${item.w}px`, height: `${item.h}px` });
      });
      if (resize) updateOverflowIndicator(active);
    };
    const finish = () => {
      active.removeEventListener("pointermove", move);
      active.removeEventListener("pointerup", finish);
      active.removeEventListener("pointercancel", finish);
      entries.forEach(entry => {
        const item = entry.item;
        entry.after = { x: item.x, y: item.y, w: item.w, h: item.h };
      });
      if (entries.some(entry => Object.keys(entry.before).some(key => entry.before[key] !== entry.after[key]))) {
        recordHistory({ kind: "batch-properties", page: publicationPage, entries, beforeFocus: focus, afterFocus: historyFocus() });
        changed(); renderThumbnails();
      }
    };
    active.addEventListener("pointermove", move);
    active.addEventListener("pointerup", finish);
    active.addEventListener("pointercancel", finish);
  });
  $("#page").addEventListener("dblclick", (event) => {
    const el = event.target.closest(".element");
    if (!el) return;
    const item = current().elements.find((entry) => entry.id === el.dataset.id);
    if (item && item.type === "text") {
      if (selectedIds.size !== 1 || selectedId !== item.id) selectItem(item.id);
      beginEditing(item, $("#page").querySelector(`[data-id="${item.id}"]`));
    }
  });
  $("#page").addEventListener("input", (event) => {
    const item = selected();
    if (item && editingId === item.id && event.target.classList.contains("element-text")) {
      const before = item.html;
      item.html = cleanHTML(event.target.innerHTML);
      if (!applyingFormat) recordProperties(current(), item, { html: before }, { html: item.html }, inputGroup(event));
      updateOverflowIndicator(event.target.closest(".element"));
      changed(); renderThumbnails();
    }
  });
  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    const content = $("#page .editing .element-text");
    if (content && selection.rangeCount && content.contains(selection.anchorNode) && content.contains(selection.focusNode)) {
      savedRange = selection.isCollapsed ? null : selection.getRangeAt(0).cloneRange();
    }
  });
  function applyFormat(command, value) {
    const item = selected();
    if (!item || item.type !== "text") return;
    const publicationPage = current();
    const before = textProperties(item);
    let content = $("#page .editing .element-text");
    if (content && savedRange && content.contains(savedRange.commonAncestorContainer)) {
      content.focus();
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(savedRange);
      applyingFormat = true;
      try { document.execCommand(command, false, value || null); } finally { applyingFormat = false; }
      savedRange = selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
      item.html = cleanHTML(content.innerHTML);
      updateOverflowIndicator(content.closest(".element"));
    } else if (command === "bold" || command === "italic" || command === "underline") {
      const tag = { bold: "b", italic: "i", underline: "u" }[command];
      const wrapper = document.createElement("div");
      wrapper.innerHTML = item.html;
      if (wrapper.childNodes.length === 1 && wrapper.firstElementChild && wrapper.firstElementChild.tagName.toLowerCase() === tag) {
        item.html = wrapper.firstElementChild.innerHTML;
      } else item.html = `<${tag}>${item.html}</${tag}>`;
      renderPage();
    } else {
      if (command === "fontName") item.font = value;
      if (command === "fontSize") item.size = Number(value);
      if (command === "foreColor") item.color = value;
      if (command.startsWith("justify")) item.align = command.slice(7).toLowerCase();
      renderPage();
    }
    recordProperties(publicationPage, item, before, textProperties(item));
    changed(); renderThumbnails(); updateToolbar();
  }
  document.querySelectorAll("[data-command], [data-align]").forEach((button) => {
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => applyFormat(button.dataset.command || `justify${button.dataset.align[0].toUpperCase()}${button.dataset.align.slice(1)}`));
  });
  $("#font-family").addEventListener("change", (event) => applyFormat("fontName", event.target.value));
  $("#font-size").addEventListener("change", (event) => {
    const size = clamp(Number(event.target.value) || 20, 8, 120);
    const item = selected();
    if (item && item.type === "text") {
      const before = item.size;
      item.size = size; savedRange = null;
      recordProperties(current(), item, { size: before }, { size });
      changed(); renderPage(); renderThumbnails();
    }
  });
  $("#text-color").addEventListener("input", (event) => {
    const item = selected();
    if (item && item.type === "shape") {
      const before = item.color;
      item.color = event.target.value;
      recordProperties(current(), item, { color: before }, { color: item.color }, "shape-color");
      changed(); renderPage(); renderThumbnails();
    } else applyFormat("foreColor", event.target.value);
  });

  function shapeStyleFromForm() {
    const mode = $("#shape-fill-mode").value;
    const number = (selector, fallback, min, max) => {
      const input = $(selector);
      return input.value === "" ? fallback : clamp(Number(input.value), min, max);
    };
    return {
      color: mode === "none" ? "transparent" : $("#shape-first-color").value,
      gradient: mode === "gradient" ? {
        color: $("#shape-second-color").value, angle: number("#shape-angle", 90, 0, 360)
      } : undefined,
      shadow: $("#shape-shadow-enabled").checked ? {
        color: $("#shape-shadow-color").value,
        opacity: number("#shape-shadow-opacity", 25, 0, 100),
        x: number("#shape-shadow-x", 4, -50, 50),
        y: number("#shape-shadow-y", 4, -50, 50),
        blur: number("#shape-shadow-blur", 8, 0, 50)
      } : undefined
    };
  }
  function updateShapeStylePreview() {
    const mode = $("#shape-fill-mode").value;
    $("#shape-first-color-label").hidden = mode === "none";
    $("#shape-second-color-label").hidden = $("#shape-angle-label").hidden = mode !== "gradient";
    document.querySelectorAll(".shape-shadow-field").forEach(label => { label.hidden = !$("#shape-shadow-enabled").checked; });
    paintShape($("#shape-style-preview"), shapeStyleFromForm());
  }
  $("#show-shape-style").addEventListener("click", () => {
    const item = selected();
    if (!item || item.type !== "shape") return;
    $("#shape-fill-mode").value = item.gradient ? "gradient" : item.color === "transparent" ? "none" : "solid";
    $("#shape-first-color").value = colorInputValue(item.color);
    $("#shape-second-color").value = colorInputValue(item.gradient && item.gradient.color, "#ffffff");
    $("#shape-angle").value = item.gradient ? item.gradient.angle : 90;
    const shadow = item.shadow || { color: "#000000", opacity: 25, x: 4, y: 4, blur: 8 };
    $("#shape-shadow-enabled").checked = Boolean(item.shadow);
    $("#shape-shadow-color").value = colorInputValue(shadow.color, "#000000");
    $("#shape-shadow-opacity").value = shadow.opacity;
    $("#shape-shadow-x").value = shadow.x;
    $("#shape-shadow-y").value = shadow.y;
    $("#shape-shadow-blur").value = shadow.blur;
    updateShapeStylePreview();
    $("#shape-style-dialog").showModal();
  });
  $("#shape-style-dialog").addEventListener("input", updateShapeStylePreview);
  $("#shape-style-dialog").addEventListener("change", updateShapeStylePreview);
  $("#apply-shape-style").addEventListener("click", () => {
    const item = selected();
    if (!item || item.type !== "shape") return;
    const before = { color: item.color, gradient: item.gradient, shadow: item.shadow };
    const after = shapeStyleFromForm();
    $("#shape-style-dialog").close();
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    Object.assign(item, after);
    recordProperties(current(), item, before, after);
    changed(); renderPage(); renderThumbnails();
  });

  $("#add-text").addEventListener("click", () => {
    addElement(text("Double-click to edit text", 160, 150, (doc.pageSetup || DEFAULT_SETUP).trifold ? 288 : 400, 100, { size: 26 }));
    beginEditing(selected(), $("#page").querySelector(`[data-id="${selectedId}"]`), true);
  });
  $("#add-shape").addEventListener("click", () => addElement(shape(200, 200, 220, 150, "#dce9dc")));
  $("#add-image").addEventListener("click", () => $("#image-input").click());
  $("#image-input").addEventListener("change", (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) { notify("Choose a PNG, JPEG, GIF, or WebP under 10 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 400 / img.width, 400 / img.height);
        addElement({ id: uid(), type: "image", x: 150, y: 150, w: Math.max(20, img.width * scale), h: Math.max(20, img.height * scale), src: reader.result });
      };
      img.onerror = () => notify("This image could not be opened.");
      img.src = reader.result;
    };
    reader.onerror = () => notify("This image could not be read.");
    reader.readAsDataURL(file);
  });
  $("#add-page").addEventListener("click", addPage);
  $("#add-page-top").addEventListener("click", addPage);
  $("#show-pages").addEventListener("click", () => $(".pages-panel").scrollIntoView({ block: "nearest" }));
  $("#open-new-tab").addEventListener("click", () => { endEditing(); renderPage(); saveLocal(); });
  $("#delete-object").addEventListener("click", removeSelected);
  $("#duplicate-object").addEventListener("click", duplicateSelected);
  $("#copy-objects").addEventListener("click", () => copyObjects(false));
  $("#cut-objects").addEventListener("click", () => copyObjects(true));
  $("#paste-objects").addEventListener("click", pasteFromClipboard);
  $("#multi-select-mode").addEventListener("click", () => {
    multiSelectMode = !multiSelectMode;
    updateLayers();
  });
  $("#select-all-objects").addEventListener("click", () => {
    endEditing();
    setSelection(current().elements.map(item => item.id));
    renderPage();
  });
  $("#clear-object-selection").addEventListener("click", () => {
    endEditing();
    setSelection([]);
    renderPage();
  });
  for (const [id, destination] of [["#bring-front", "front"], ["#bring-forward", "forward"], ["#send-backward", "backward"], ["#send-back", "back"]]) {
    $(id).addEventListener("click", () => reorderSelected(destination));
  }
  $("#edit-layer").addEventListener("click", () => {
    const item = selected();
    if (item && item.type === "text") beginEditing(item, $("#page").querySelector(`[data-id="${item.id}"]`));
  });
  $("#document-name").addEventListener("input", (event) => {
    const before = doc.name;
    doc.name = event.target.value.slice(0, 120);
    if (before !== doc.name) {
      const focus = historyFocus();
      recordHistory({ kind: "name", before, after: doc.name, beforeFocus: focus, afterFocus: focus }, inputGroup(event));
      changed();
    }
  });
  for (const [id, direction] of [["#undo", "undo"], ["#redo", "redo"]]) {
    $(id).addEventListener("mousedown", event => event.preventDefault());
    $(id).addEventListener("click", () => applyHistory(direction));
  }
  for (const selector of ["#page", "#document-name"]) {
    $(selector).addEventListener("beforeinput", event => {
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        event.preventDefault();
        applyHistory(event.inputType === "historyUndo" ? "undo" : "redo");
      }
    });
  }
  $("#zoom-out").addEventListener("click", () => { fitMode = false; zoom = clamp(zoom - .1, .3, 1.5); updateZoom(); });
  $("#zoom-in").addEventListener("click", () => { fitMode = false; zoom = clamp(zoom + .1, .3, 1.5); updateZoom(); });
  $("#zoom-fit").addEventListener("click", () => { fitMode = true; updateZoom(); });
  window.addEventListener("resize", updateZoom);
  window.addEventListener("beforeunload", saveLocal);
  function chosenPageSetup() {
    return { size: $("#paper-size").value, orientation: $("#paper-orientation").value, ...($("#trifold-guides-option").checked ? { trifold: true } : {}) };
  }
  function countOutsidePage(setup) {
    const { width, height } = pageDimensions(setup);
    return doc.pages.reduce((count, publicationPage) => count + publicationPage.elements.filter(item =>
      item.x < 0 || item.y < 0 || item.x + item.w > width || item.y + item.h > height
    ).length, 0);
  }
  function updatePageSetupWarning() {
    const count = countOutsidePage(chosenPageSetup());
    $("#page-setup-warning").textContent = count
      ? `${count} object${count === 1 ? "" : "s"} would extend beyond the page and may not print. Your content will not be deleted.`
      : "";
  }
  $("#show-page-setup").addEventListener("click", () => {
    const setup = doc.pageSetup || DEFAULT_SETUP;
    $("#paper-size").value = setup.size;
    $("#paper-orientation").value = setup.orientation;
    $("#trifold-guides-option").checked = Boolean(setup.trifold);
    updatePageSetupWarning();
    $("#page-setup-dialog").showModal();
  });
  $("#paper-size").addEventListener("change", updatePageSetupWarning);
  $("#paper-orientation").addEventListener("change", updatePageSetupWarning);
  $("#apply-page-setup").addEventListener("click", () => {
    const before = doc.pageSetup || DEFAULT_SETUP;
    const after = chosenPageSetup();
    if (before.size === after.size && before.orientation === after.orientation && Boolean(before.trifold) === Boolean(after.trifold)) {
      $("#page-setup-dialog").close();
      return;
    }
    const count = countOutsidePage(after);
    if (count && !confirm(`${count} object${count === 1 ? "" : "s"} will extend beyond the page and may not print. The content will be kept. Change the page setup anyway?`)) return;
    endEditing();
    const focus = historyFocus();
    doc.pageSetup = after;
    recordHistory({ kind: "setup", before: { ...before }, after: { ...after }, beforeFocus: focus, afterFocus: focus });
    $("#page-setup-dialog").close();
    changed(); render();
  });
  document.addEventListener("keydown", (event) => {
    if (document.querySelector("dialog[open]") || event.isComposing) return;
    const historyKey = (event.ctrlKey || event.metaKey) && !event.altKey &&
      (event.key.toLowerCase() === "z" || event.key.toLowerCase() === "y");
    const nativeField = event.target.closest("input, select, textarea") && event.target.id !== "document-name";
    if (historyKey && !nativeField) {
      event.preventDefault();
      applyHistory(event.key.toLowerCase() === "y" || event.shiftKey ? "redo" : "undo");
      return;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) coalescing = null;
    if (event.target.closest("input, select, textarea, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "a" &&
        (event.target === document.body || event.target.closest("#page, #layer-list, .selection-controls"))) {
      event.preventDefault(); endEditing(); setSelection(current().elements.map(item => item.id)); renderPage();
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selectedIds.size) { event.preventDefault(); removeSelected(); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d" && selectedIds.size) { event.preventDefault(); duplicateSelected(); }
    if (event.key === "Escape" && selectedIds.size) { endEditing(); setSelection([]); renderPage(); }
  });

  $("#save-project").addEventListener("click", () => {
    endEditing(); renderPage(); saveLocal();
    const blob = new Blob([JSON.stringify({ version: 1, ...doc }, null, 2)], { type: "application/json" });
    if (blob.size > LARGE_PROJECT_SIZE && !confirm("This is a large project. It may take longer to open and may not fit in browser storage. Keep the downloaded file as a backup. Download it now?")) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `${(doc.name.trim() || "publication").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")}.openpublisher`;
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("New backup downloaded. Existing files are unchanged.");
  });
  $("#open-project").addEventListener("click", () => $("#project-input").click());
  $("#project-input").addEventListener("change", (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > LARGE_PROJECT_SIZE && !confirm("This is a large project. Opening it may take longer and it may not fit in browser storage. Continue?")) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const loaded = validateDocument(JSON.parse(reader.result));
        if (!confirm("Open this project? This replaces the current document. Save it first if you'd like to keep it.")) return;
        doc = loaded; currentPage = 0; setSelection([]); editingId = null; savedRange = null; protectStoredDocument = false; resetHistory();
        saveLocal(); render();
        notify(storageAvailable && tabStorageAvailable ? "Project opened." : "Project opened, but browser recovery is limited. Download a backup.");
      } catch { notify("Could not open this project file."); }
    };
    reader.onerror = () => notify("Could not read this project file.");
    reader.readAsText(file);
  });
  function bookletSides() {
    const count = doc.pages.length;
    const padded = Math.ceil(count / 4) * 4;
    const sides = [];
    for (let sheet = 0; sheet < padded / 4; sheet++) {
      sides.push([padded - 1 - sheet * 2, sheet * 2], [sheet * 2 + 1, padded - 2 - sheet * 2]);
    }
    return sides.map(pair => pair.map(index => index < count ? index : null));
  }
  function fillBookletSlot(slot, pageIndex, slotWidth, slotHeight, className) {
    if (pageIndex === null) return;
    const source = pageDimensions();
    const scale = Math.min(slotWidth / source.width, slotHeight / source.height);
    const content = document.createElement("div");
    content.className = className;
    Object.assign(content.style, {
      width: `${source.width}px`, height: `${source.height}px`,
      left: `${(slotWidth - source.width * scale) / 2}px`,
      top: `${(slotHeight - source.height * scale) / 2}px`,
      transform: `scale(${scale})`
    });
    content.append(...doc.pages[pageIndex].elements.map(item => elementNode(item)));
    slot.append(content);
  }
  function renderBookletPreview() {
    const output = $("#booklet-preview");
    const paper = pageDimensions({ size: $("#booklet-paper").value, orientation: "landscape" });
    const width = 220, height = width * paper.height / paper.width;
    output.replaceChildren(...bookletSides().map((pair, index) => {
      const side = document.createElement("section");
      side.className = "booklet-side";
      const heading = document.createElement("h3");
      heading.textContent = `Sheet ${Math.floor(index / 2) + 1} — ${index % 2 ? "back" : "front"}`;
      const visual = document.createElement("div");
      visual.className = "booklet-side-visual";
      visual.style.width = `${width}px`;
      visual.style.height = `${height}px`;
      const labels = document.createElement("div");
      labels.className = "booklet-side-labels";
      pair.forEach(pageIndex => {
        const slot = document.createElement("div");
        slot.className = "booklet-preview-slot";
        fillBookletSlot(slot, pageIndex, width / 2, height, "booklet-preview-content");
        visual.append(slot);
        const label = document.createElement("span");
        label.className = "booklet-preview-slot-label";
        label.textContent = pageIndex === null ? "Blank" : `Page ${pageIndex + 1}`;
        labels.append(label);
      });
      side.append(heading, visual, labels);
      return side;
    }));
  }
  function printDocument(bookletSize = null) {
    const output = $("#print-pages");
    if (bookletSize) {
      const paper = pageDimensions({ size: bookletSize, orientation: "landscape" });
      $("#print-page-size").textContent = `@page { size: ${paper.printWidth} ${paper.printHeight}; margin: 0; }`;
      output.replaceChildren(...bookletSides().map(pair => {
        const sheet = document.createElement("div");
        sheet.className = "print-page";
        sheet.style.width = `${paper.width}px`;
        sheet.style.height = `${paper.height}px`;
        pair.forEach((pageIndex, index) => {
          const slot = document.createElement("div");
          slot.className = "booklet-slot";
          slot.style.left = `${index * 50}%`;
          if (pageIndex !== null) slot.dataset.page = String(pageIndex + 1);
          fillBookletSlot(slot, pageIndex, paper.width / 2, paper.height, "booklet-content");
          sheet.append(slot);
        });
        return sheet;
      }));
    } else {
      const paper = pageDimensions();
      $("#print-page-size").textContent = `@page { size: ${paper.printWidth} ${paper.printHeight}; margin: 0; }`;
      output.replaceChildren(...doc.pages.map((p) => {
        const sheet = document.createElement("div");
        sheet.className = "print-page";
        sheet.append(...p.elements.map((item) => elementNode(item)));
        return sheet;
      }));
    }
    window.print();
  }
  function preparePrint(bookletSize = null) {
    pendingPrint = bookletSize;
    endEditing(); renderPage(); saveLocal();
    const overflowing = findOverflowingText();
    if (!overflowing.length) {
      printDocument(pendingPrint);
      return;
    }
    const list = $("#overflow-list");
    list.replaceChildren(...overflowing.map(entry => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "overflow-location";
      button.textContent = `Page ${entry.pageIndex + 1}, text box ${entry.textBoxNumber}`;
      button.addEventListener("click", () => {
        $("#overflow-dialog").close();
        currentPage = entry.pageIndex;
        setSelection([entry.id]);
        editingId = null;
        savedRange = null;
        render();
        $("#page").querySelector(`[data-id="${entry.id}"]`).scrollIntoView({ block: "center", inline: "nearest" });
      });
      return button;
    }));
    $("#overflow-dialog").showModal();
  }
  $("#print-project").addEventListener("click", () => {
    if ((doc.pageSetup || DEFAULT_SETUP).trifold) $("#trifold-print-dialog").showModal();
    else preparePrint();
  });
  $("#continue-trifold-print").addEventListener("click", () => {
    $("#trifold-print-dialog").close();
    preparePrint();
  });
  $("#show-booklet").addEventListener("click", () => {
    endEditing(); renderPage();
    $("#booklet-trifold-warning").hidden = !(doc.pageSetup || DEFAULT_SETUP).trifold;
    $("#booklet-paper").value = (doc.pageSetup || DEFAULT_SETUP).size;
    renderBookletPreview();
    $("#booklet-dialog").showModal();
  });
  $("#print-trifold-instead").addEventListener("click", () => {
    $("#booklet-dialog").close();
    $("#trifold-print-dialog").showModal();
  });
  $("#booklet-paper").addEventListener("change", renderBookletPreview);
  $("#print-booklet").addEventListener("click", () => {
    const size = $("#booklet-paper").value;
    $("#booklet-dialog").close();
    preparePrint(size);
  });
  $("#overflow-back").addEventListener("click", () => $("#overflow-dialog").close());
  $("#overflow-print-anyway").addEventListener("click", () => {
    $("#overflow-dialog").close();
    printDocument(pendingPrint);
  });
  $("#choose-template").addEventListener("click", () => $("#template-dialog").showModal());
  $("#show-help").addEventListener("click", () => $("#help-dialog").showModal());
  $("#show-feedback").addEventListener("click", () => $("#feedback-dialog").showModal());
  document.querySelectorAll(".close-dialog, .dialog-cancel").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  document.querySelectorAll("[data-template]").forEach((button) => button.addEventListener("click", () => {
    if (!confirm("Start a new document? This replaces the current document. Save it first if you'd like to keep it.")) return;
    doc = makeDocument(button.dataset.template); currentPage = 0; setSelection([]); editingId = null; savedRange = null; protectStoredDocument = false; resetHistory();
    $("#template-dialog").close(); saveLocal(); render();
  }));
  let restored = true;
  try {
    let saved = null;
    try { saved = sessionStorage.getItem(TAB_STORAGE_KEY); } catch { tabStorageAvailable = false; }
    if (saved === null) saved = localStorage.getItem(STORAGE_KEY);
    doc = saved !== null ? validateDocument(JSON.parse(saved)) : makeDocument("program");
  } catch {
    restored = false;
    protectStoredDocument = true;
    doc = makeDocument("program");
    $("#save-status").textContent = "Could not restore local document";
    notify("Your last document could not be restored. It has not been overwritten.");
  }
  render();
  resetHistory();
  if (restored) saveLocal();
  initializeReleaseNotes();
})();
