// quirks/attention.js — hover a word in the bio, see what it "attends" to
//
// This is a TOY attention pattern, not a real model. For a hovered word i,
// every other word j gets a score:
//
//     score(i, j) = -|i - j| / 5            nearby words matter more
//                 + 2.5 if same topic        related words matter a lot more
//                 - 2   if j is a filler     "the", "and", "to"… matter little
//
// then the scores go through softmax, exactly like real attention:
//
//     weight(i, j) = exp(score(i, j)) / Σ_k exp(score(i, k))
//
// and we draw a curved line to the top 6 words, thicker = more weight.
// The lines draw themselves in one after another (strongest first) and
// fade out when the mouse leaves.
//
// File layout:
//   A. Settings: topics and filler words (edit these if you change the bio)
//   B. Split the bio into word <span>s
//   C. Compute weights
//   D. Draw lines in an SVG on top of the paragraph

(function () {
  if (window.QUIRK_SETTINGS.attention !== "1") {
    return;
  }

  const bio = document.getElementById("hero-bio");
  if (bio === null) {
    return;
  }

  // ======================================================
  // A. Settings
  // ======================================================

  // Words (lowercase, no punctuation) → topic. Words in the same topic
  // attend to each other strongly.
  const TOPICS = {
    "machine": "build", "learning": "build", "building": "build", "explored": "build", "fields": "build", "year": "build", "bits": "build", "pilani": "build", "goa": "build", "campus": "build",
    "mechanistic": "interp", "interpretability": "interp", "understanding": "interp", "think": "interp", "work": "interp", "models": "interp",
    "llm": "llm", "reasoning": "llm",
    "distillation": "distill",
    "rl": "rl", "world": "rl",
    "artificial": "ai", "intelligence": "ai", "radical": "ai", "change": "ai", "obsessed": "ai",
    "currently": "now", "working": "now",
    "music": "life", "coffee": "life", "black": "life", "listen": "life", "drink": "life", "free": "life", "time": "life"
  };

  const FILLER = [
    "i", "a", "an", "the", "to", "of", "and", "how", "can", "they", "way",
    "see", "do", "by", "about", "what", "into", "one", "gets", "like", "without", "being", "from",
    "first", "my", "here", "are", "i've", "i'm", "these", "in", "with", "is", "going", "bring", "through", "at"
  ];

  const MAX_LINES = 6;

  // ======================================================
  // B. Split the bio into words
  // ======================================================

  const words = []; // { element, key } for each real word
  bio.classList.add("attn-host");

  // Make one <span class="attn-word"> for a word
  function makeWordSpan(text) {
    const span = document.createElement("span");
    span.className = "attn-word";
    span.textContent = text;
    // "behave," → "behave"   (strip punctuation for lookups; keep ' and -)
    const key = text.toLowerCase().replace(/[^a-z'\-]/g, "");
    words.push({ element: span, key: key });
    return span;
  }

  // Replace a text node with word spans (spaces stay as plain text)
  function splitTextNode(textNode) {
    const fragment = document.createDocumentFragment();
    const pieces = textNode.textContent.split(/(\s+)/); // keep the spaces as pieces
    pieces.forEach(function (piece) {
      if (piece === "") {
        return;
      }
      if (piece.trim() === "") {
        fragment.appendChild(document.createTextNode(piece));
      } else {
        fragment.appendChild(makeWordSpan(piece));
      }
    });
    textNode.parentNode.replaceChild(fragment, textNode);
  }

  // Go through the paragraph: plain text gets split into words; a link
  // (like "music") keeps working, with its word wrapped inside it
  Array.from(bio.childNodes).forEach(function (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      splitTextNode(node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      Array.from(node.childNodes).forEach(function (inner) {
        if (inner.nodeType === Node.TEXT_NODE) {
          splitTextNode(inner);
        }
      });
    }
  });

  // The SVG layer the lines are drawn in
  const SVG_NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "attn-svg");
  svg.setAttribute("aria-hidden", "true");
  bio.appendChild(svg);

  // ======================================================
  // C. Compute weights
  // ======================================================

  function attentionWeights(sourceIndex) {
    const sourceTopic = TOPICS[words[sourceIndex].key];
    const scores = [];

    for (let j = 0; j < words.length; j++) {
      if (j === sourceIndex) {
        scores.push(-Infinity); // a word doesn't draw a line to itself
        continue;
      }
      let score = -Math.abs(sourceIndex - j) / 5;
      const targetTopic = TOPICS[words[j].key];
      if (sourceTopic !== undefined && sourceTopic === targetTopic) {
        score = score + 2.5;
      }
      if (FILLER.indexOf(words[j].key) !== -1) {
        score = score - 2;
      }
      scores.push(score);
    }

    // Softmax. Subtracting the max first keeps exp() from overflowing.
    const maxScore = Math.max.apply(null, scores);
    let total = 0;
    const exps = scores.map(function (score) {
      const value = Math.exp(score - maxScore);
      total = total + value;
      return value;
    });
    return exps.map(function (value) {
      return value / total;
    });
  }

  // ======================================================
  // D. Draw
  // ======================================================

  // Lines draw themselves in (strongest first) and fade out when you
  // move away, instead of popping in and out.
  const DRAW_MS = 520;       // how long one line takes to draw
  const STAGGER_MS = 70;     // delay between one line and the next
  const FADE_OUT_MS = 300;
  let clearTimer = null;

  function removeLinesNow() {
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }
    words.forEach(function (word) {
      word.element.classList.remove("attn-source");
    });
  }

  // Fade the whole SVG out, then empty it
  function clearLines() {
    svg.style.transition = "opacity " + FADE_OUT_MS + "ms ease";
    svg.style.opacity = "0";
    words.forEach(function (word) {
      word.element.classList.remove("attn-source");
    });
    clearTimeout(clearTimer);
    clearTimer = setTimeout(removeLinesNow, FADE_OUT_MS);
  }

  // Top-centre of a word, relative to the paragraph
  function anchorPoint(element) {
    const hostRect = bio.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - hostRect.left + rect.width / 2,
      y: rect.top - hostRect.top + 3
    };
  }

  function showAttention(sourceIndex) {
    clearTimeout(clearTimer);
    removeLinesNow();
    svg.style.transition = "none";
    svg.style.opacity = "1";

    const animate = !window.prefersReducedMotion();
    const weights = attentionWeights(sourceIndex);

    // Indices of the top MAX_LINES weights, strongest first
    const order = weights
      .map(function (weight, index) { return { weight: weight, index: index }; })
      .sort(function (a, b) { return b.weight - a.weight; })
      .slice(0, MAX_LINES);

    const strongest = order[0].weight;
    const start = anchorPoint(words[sourceIndex].element);
    const accent = window.cssColor("--accent");

    order.forEach(function (entry, rank) {
      const end = anchorPoint(words[entry.index].element);
      const relative = entry.weight / strongest; // 1 for the strongest line
      const delay = rank * STAGGER_MS;

      // A quadratic curve that arches up above both words
      const controlX = (start.x + end.x) / 2;
      const controlY = Math.min(start.y, end.y) - 18 - Math.abs(start.x - end.x) * 0.08;

      const pathElement = document.createElementNS(SVG_NS, "path");
      pathElement.setAttribute(
        "d",
        "M " + start.x + " " + start.y + " Q " + controlX + " " + controlY + " " + end.x + " " + end.y
      );
      pathElement.setAttribute("fill", "none");
      pathElement.setAttribute("stroke", accent);
      pathElement.setAttribute("stroke-width", (0.6 + 1.6 * relative).toFixed(2));
      pathElement.setAttribute("stroke-opacity", (0.18 + 0.5 * relative).toFixed(2));
      pathElement.setAttribute("stroke-linecap", "round");
      svg.appendChild(pathElement);

      // A small dot on the word being attended to
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", end.x);
      dot.setAttribute("cy", end.y);
      dot.setAttribute("r", (1.2 + 1.3 * relative).toFixed(2));
      dot.setAttribute("fill", accent);
      dot.setAttribute("fill-opacity", (0.3 + 0.5 * relative).toFixed(2));
      svg.appendChild(dot);

      if (!animate) {
        return;
      }

      // The drawing trick: make the dash exactly as long as the line,
      // shift it fully out of view (dashoffset = length), then slide the
      // offset to 0 so the line appears to draw itself from the hovered word.
      const length = pathElement.getTotalLength();
      pathElement.style.strokeDasharray = length + " " + length;
      pathElement.style.strokeDashoffset = String(length);
      dot.style.opacity = "0";

      // Force the browser to register the starting state before animating
      pathElement.getBoundingClientRect();

      pathElement.style.transition = "stroke-dashoffset " + DRAW_MS + "ms cubic-bezier(0.25, 0.8, 0.25, 1) " + delay + "ms";
      pathElement.style.strokeDashoffset = "0";
      dot.style.transition = "opacity 250ms ease " + (delay + DRAW_MS * 0.8) + "ms";
      dot.style.opacity = "1";
    });

    words[sourceIndex].element.classList.add("attn-source");
  }

  // Mouse: hover. Touch: tap (a tap fires mouseover on most phones too).
  words.forEach(function (word, index) {
    word.element.addEventListener("mouseenter", function () {
      showAttention(index);
    });
    word.element.addEventListener("click", function () {
      showAttention(index);
    });
  });

  bio.addEventListener("mouseleave", clearLines);
  window.addEventListener("resize", clearLines);
})();
