// quirks/logitlens.js — the name "decodes" layer by layer, like a logit lens
//
// The logit lens reads a model's guess at every layer, not just the last.
// Early layers guess badly; later layers converge on the answer.
// Here each letter of the name gets a random layer at which it "locks in".
// Before that layer it shows a wrong guess (greyed out).
//
// Plays once on page load, and again when you hover the name.

(function () {
  if (window.QUIRK_SETTINGS.decode !== "1") {
    return;
  }

  const nameElement = document.getElementById("hero-name");
  if (nameElement === null) {
    return;
  }

  const FINAL_TEXT = nameElement.textContent.trim(); // "Wildan"
  const LAYERS = 12;
  const MS_PER_LAYER = 110;
  const WRONG_GUESSES = "abcdefghijklmnopqrstuvwxyzAEIOUW";

  // Screen readers always get the real name, never the scrambled letters
  nameElement.setAttribute("aria-label", FINAL_TEXT);

  let playing = false;

  function randomWrongLetter(correct) {
    let letter = correct;
    while (letter === correct) {
      letter = WRONG_GUESSES[Math.floor(Math.random() * WRONG_GUESSES.length)];
    }
    return letter;
  }

  function play() {
    if (playing || window.prefersReducedMotion()) {
      return;
    }
    playing = true;

    // The layer at which each letter becomes correct.
    // The first letter locks in early, like a strong first-token prior.
    const lockLayer = [];
    for (let i = 0; i < FINAL_TEXT.length; i++) {
      if (i === 0) {
        lockLayer.push(3);
      } else {
        lockLayer.push(4 + Math.floor(Math.random() * (LAYERS - 4)));
      }
    }

    // One <span> per letter, so each can be styled on its own
    nameElement.textContent = "";
    const letterSpans = [];
    for (let i = 0; i < FINAL_TEXT.length; i++) {
      const span = document.createElement("span");
      span.className = "lens-char unsure";
      span.setAttribute("aria-hidden", "true");
      nameElement.appendChild(span);
      letterSpans.push(span);
    }

    let layer = 0;

    function showLayer() {
      for (let i = 0; i < FINAL_TEXT.length; i++) {
        if (layer >= lockLayer[i]) {
          letterSpans[i].textContent = FINAL_TEXT[i];
          letterSpans[i].classList.remove("unsure");
        } else {
          letterSpans[i].textContent = randomWrongLetter(FINAL_TEXT[i]);
        }
      }

      if (layer < LAYERS) {
        layer = layer + 1;
        setTimeout(showLayer, MS_PER_LAYER);
      } else {
        // Done: put the plain name back
        nameElement.textContent = FINAL_TEXT;
        playing = false;
      }
    }

    showLayer();
  }

  nameElement.addEventListener("mouseenter", play);
  play();
})();
