// site.js — quirk settings, menu, emails, and the writing list
//
// What it does, in order:
// 1. Decide which quirks are switched on (QUIRK_SETTINGS)
// 2. Fill in the email addresses + copy buttons (contact page)
// 3. Load data/posts.json   → "writing"
//
// Safety note: everything from the JSON files is inserted with
// textContent, never innerHTML, so a stray "<" in a title can't
// break the page or run code.


// ---------- 1. Quirk settings ----------
// Change the DEFAULTS here once you've decided what to keep.
// For testing you can override them in the address bar, e.g.
//   index.html?hero=none&quote=0&decode=0&attention=1

const QUIRK_DEFAULTS = {
  hero: "landscape",  // page background: "landscape" or "none"
  quote: "1",         // Latin quote decoding beside the name: "1" on, "0" off
  decode: "1",        // logit-lens name decode: "1" on, "0" off
  attention: "1"      // attention-on-hover bio: "1" on, "0" off
};

function readQuirkSettings() {
  const params = new URLSearchParams(window.location.search);
  const settings = {
    hero: QUIRK_DEFAULTS.hero,
    quote: QUIRK_DEFAULTS.quote,
    decode: QUIRK_DEFAULTS.decode,
    attention: QUIRK_DEFAULTS.attention
  };
  if (params.has("hero")) {
    settings.hero = params.get("hero");
  }
  if (params.has("quote")) {
    settings.quote = params.get("quote");
  }
  if (params.has("decode")) {
    settings.decode = params.get("decode");
  }
  if (params.has("attention")) {
    settings.attention = params.get("attention");
  }
  return settings;
}

// The quirk files read this global
window.QUIRK_SETTINGS = readQuirkSettings();

// Shared helper for the quirks: should we avoid animation?
window.prefersReducedMotion = function () {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

// Shared helper for the quirks: read a colour from the CSS variables,
// so canvases match the current light/dark theme.
window.cssColor = function (variableName) {
  return getComputedStyle(document.documentElement).getPropertyValue(variableName).trim();
};


// ---------- Small helpers ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// "2026-12-22" → "22 dec 2026"
function formatDate(isoDate) {
  const parts = isoDate.split("-");
  const year = parts[0];
  const monthIndex = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  return day + " " + MONTHS[monthIndex] + " " + year;
}

// Make an element with a class and text in one go
function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

// Fetch a JSON file. Returns null (instead of crashing) if it fails,
// e.g. when the page is opened as a file:// instead of via a server.
async function loadJSON(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch (error) {
    console.warn("Could not load " + path, error);
    return null;
  }
}

function showEmptyNote(listElement, message) {
  listElement.innerHTML = "";
  const note = makeElement("li", "empty-note", message);
  listElement.appendChild(note);
}


// ---------- 2. Emails (contact page) ----------
// The HTML only has data-user and data-domain, so a bot reading the raw
// HTML never sees "name@domain". The address is joined here, in the browser.

function setUpEmails() {
  const addresses = document.querySelectorAll(".contact-address");
  addresses.forEach(function (element) {
    const user = element.getAttribute("data-user");
    const domain = element.getAttribute("data-domain");
    element.textContent = user + "@" + domain;
  });

  const buttons = document.querySelectorAll(".copy-button");
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      // The button's data-copy-from names the id of the address to copy
      const source = document.getElementById(button.getAttribute("data-copy-from"));
      copyText(source.textContent, button);
    });
  });
}

function copyText(text, button) {
  function showCopied() {
    button.textContent = "copied";
    button.classList.add("copied");
    setTimeout(function () {
      button.textContent = "copy";
      button.classList.remove("copied");
    }, 1500);
  }

  // Modern way first; it needs https (GitHub Pages has it) or localhost
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(showCopied).catch(function () {
      fallbackCopy(text);
      showCopied();
    });
  } else {
    fallbackCopy(text);
    showCopied();
  }
}

// Older way: put the text in a hidden box, select it, "copy"
function fallbackCopy(text) {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "absolute";
  box.style.left = "-9999px";
  document.body.appendChild(box);
  box.select();
  try {
    document.execCommand("copy");
  } catch (error) {
    // nothing else to try; the address is still on screen to copy by hand
  }
  document.body.removeChild(box);
}


// ---------- 4. Writing ----------

async function renderPosts() {
  const list = document.getElementById("post-list");
  if (list === null) {
    return;
  }

  const posts = await loadJSON("data/posts.json");
  if (posts === null || posts.length === 0) {
    showEmptyNote(list, "First posts coming soon: the curious agent writeup is up next.");
    return;
  }

  list.innerHTML = "";

  // Home page shows the 3 newest (build.py already sorts newest first)
  const newest = posts.slice(0, 3);
  newest.forEach(function (post) {
    const li = makeElement("li");
    li.appendChild(makeElement("span", "mono", formatDate(post.date)));
    const anchor = makeElement("a", null, post.title);
    anchor.href = "writing/" + post.slug + ".html";
    li.appendChild(anchor);
    list.appendChild(li);
  });
}


// ---------- Menu ----------
// The dropdown is a <details> element, which opens and closes itself when
// "menu" is clicked. This adds two things:
//   1. Closing plays a short fade-out (CSS .closing) before it actually closes
//   2. Clicking anywhere else, or pressing Esc, closes it too

function setUpMenu() {
  const menu = document.querySelector(".menu");
  if (menu === null) {
    return;
  }
  const summary = menu.querySelector("summary");

  function closeMenu() {
    if (!menu.open || menu.classList.contains("closing")) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      menu.open = false;
      return;
    }
    menu.classList.add("closing");
    setTimeout(function () {
      menu.open = false;
      menu.classList.remove("closing");
    }, 150); // same length as the menu-out animation in style.css
  }

  // Clicking "menu" while it's open: run our animated close instead of
  // letting the browser snap it shut
  summary.addEventListener("click", function (event) {
    if (menu.open) {
      event.preventDefault();
      closeMenu();
    }
  });

  document.addEventListener("click", function (event) {
    if (!menu.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeMenu();
    }
  });
}


// ---------- Run everything ----------

setUpMenu();
setUpEmails();
renderPosts();
