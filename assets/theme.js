// theme.js — sets the site's look before the page paints
//
// The site is dark-only: data-theme="dark" on <html> switches style.css to
// its dark colours. (The light colours are still in style.css under :root,
// in case you ever want them back.)
//
// FONT_MODE picks the typeface for the whole site:
//   "serif" → Newsreader for text, JetBrains Mono for labels (the default)
//   "mono"  → JetBrains Mono everywhere
const FONT_MODE = "mono";

document.documentElement.setAttribute("data-theme", "dark");
document.documentElement.setAttribute("data-font", FONT_MODE);
