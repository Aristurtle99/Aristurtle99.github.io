// quirks/quote.js — the Latin quote decodes itself, logit-lens style
//
// The motto on the Fields Medal (from the Roman poet Manilius).
// Same idea as the name (quirks/logitlens.js): every letter starts as a
// wrong guess (greyed out) and "locks in" at a random layer, the way a
// logit lens shows a model's guess getting better layer by layer.
// Once every letter is right, the English meaning fades in underneath.
//
// It plays once when the page loads; hovering the quote plays it again.
// It sits centred just under the name.

(function () {
  if (window.QUIRK_SETTINGS.quote !== "1") {
    return;
  }

  const QUOTE = "Transire suum pectus mundoque potiri";
  const MEANING = "to surpass one's understanding and master the world";

  const LAYERS = 16;
  const MS_PER_LAYER = 110;
  const WRONG_LOWER = "abcdefghijklmnopqrstuvwxyz";
  const WRONG_UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  // ---- Build the box ----
  const box = document.createElement("div");
  box.className = "quote";

  const line = document.createElement("div");
  line.className = "quote-text";
  line.setAttribute("aria-label", QUOTE + " (" + MEANING + ")");
  line.textContent = QUOTE;

  const meaning = document.createElement("div");
  meaning.className = "quote-meaning";
  meaning.setAttribute("aria-hidden", "true");
  meaning.textContent = MEANING;

  box.appendChild(line);
  box.appendChild(meaning);

  // It goes right after the name (on the home page CSS centres it there)
  const name = document.querySelector(".hero-name");
  if (name !== null) {
    name.insertAdjacentElement("afterend", box);
  } else {
    document.body.appendChild(box);
  }

  // ---- The decode ----

  function randomWrongLetter(correct) {
    let pool = WRONG_LOWER;
    if (correct === correct.toUpperCase()) {
      pool = WRONG_UPPER; // keep capitals as capitals
    }
    let letter = correct;
    while (letter === correct) {
      letter = pool[Math.floor(Math.random() * pool.length)];
    }
    return letter;
  }

  let playing = false;

  function play() {
    if (playing) {
      return;
    }
    playing = true;
    meaning.style.opacity = "0";

    // The layer at which each character becomes correct.
    // Spaces are "known" from the start, so word shapes show immediately.
    const lockLayer = [];
    for (let i = 0; i < QUOTE.length; i++) {
      if (QUOTE[i] === " ") {
        lockLayer.push(0);
      } else {
        lockLayer.push(2 + Math.floor(Math.random() * (LAYERS - 2)));
      }
    }

    // One <span> per character. aria-hidden: screen readers use the
    // aria-label on the line instead of the scrambled letters.
    line.textContent = "";
    const spans = [];
    for (let i = 0; i < QUOTE.length; i++) {
      const span = document.createElement("span");
      span.className = "lens-char unsure";
      span.setAttribute("aria-hidden", "true");
      line.appendChild(span);
      spans.push(span);
    }

    let layer = 0;

    function showLayer() {
      for (let i = 0; i < QUOTE.length; i++) {
        if (layer >= lockLayer[i]) {
          spans[i].textContent = QUOTE[i];
          spans[i].classList.remove("unsure");
        } else {
          spans[i].textContent = randomWrongLetter(QUOTE[i]);
        }
      }

      if (layer < LAYERS) {
        layer = layer + 1;
        setTimeout(showLayer, MS_PER_LAYER);
      } else {
        // Done: plain text back, then the meaning fades in
        line.textContent = QUOTE;
        meaning.style.opacity = "1";
        playing = false;
      }
    }

    showLayer();
  }

  line.addEventListener("mouseenter", play);

  if (window.prefersReducedMotion()) {
    meaning.style.opacity = "1"; // no animation: just show both lines
  } else {
    play();
  }
})();
