// quirks/landscape.js — a ball doing gradient descent on a loss landscape,
// drawn faintly behind the whole home page
//
// Every page load makes a new random landscape: a gentle bowl plus a few
// Gaussian "wells" (local minima). Its contour lines are drawn once,
// like a topographic map. A ball starts somewhere random and rolls downhill
// with SGD + momentum:
//
//     v ← β·v − η·∇L(θ) + noise        (β = momentum, η = learning rate)
//     θ ← θ + v
//
// When it settles in a minimum (local or global), it rests for a moment,
// then restarts from a new random point. A tiny label beside the ball
// shows the current loss and step count.
//
// File layout:
//   A. The landscape: random wells, the loss function L and its gradient
//   B. Contours: drawn once per resize/theme change onto a hidden canvas
//   C. The ball: SGD with momentum, settling, restarting
//   D. Drawing + loop

(function () {
  if (window.QUIRK_SETTINGS.hero !== "landscape") {
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.className = "ambient-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const context = canvas.getContext("2d");

  // Contours are slow to draw, so they go on this hidden canvas once,
  // and every frame just copies it (fast)
  const contourCanvas = document.createElement("canvas");
  const contourContext = contourCanvas.getContext("2d");

  let width = 0;
  let height = 0;

  // ======================================================
  // A. The landscape
  // ======================================================
  // Coordinates: u goes 0 → width/height (left to right), v goes 0 → 1
  // (top to bottom). Dividing both by the window HEIGHT keeps wells round.

  let wells = [];
  let bowl = { u: 0.5, v: 0.5, strength: 0.6 };

  function randomBetween(low, high) {
    return low + Math.random() * (high - low);
  }

  function makeLandscape() {
    const aspect = width / height;
    wells = [];
    for (let i = 0; i < 6; i++) {
      wells.push({
        u: randomBetween(0.05, aspect - 0.05),
        v: randomBetween(0.08, 0.92),
        spread: randomBetween(0.006, 0.03),  // how wide the well is
        depth: randomBetween(0.5, 1.3)       // how deep it goes
      });
    }
    bowl = { u: aspect / 2, v: 0.5, strength: 0.5 };
  }

  // The loss L(u, v): bowl − sum of Gaussian wells
  function loss(u, v) {
    let value = bowl.strength * ((u - bowl.u) * (u - bowl.u) + (v - bowl.v) * (v - bowl.v));
    for (let i = 0; i < wells.length; i++) {
      const well = wells[i];
      const du = u - well.u;
      const dv = v - well.v;
      value = value - well.depth * Math.exp(-(du * du + dv * dv) / well.spread);
    }
    return value;
  }

  // Gradient by central differences: (L(x + h) − L(x − h)) / 2h
  function gradient(u, v) {
    const h = 0.0005;
    return [
      (loss(u + h, v) - loss(u - h, v)) / (2 * h),
      (loss(u, v + h) - loss(u, v - h)) / (2 * h)
    ];
  }

  // ======================================================
  // B. Contours
  // ======================================================

  const CONTOUR_SPACING = 0.14;   // loss difference between two lines
  let lowestLoss = 0;            // used to show loss as "distance above the minimum"

  function drawContours() {
    const ratio = window.devicePixelRatio || 1;
    contourCanvas.width = Math.round(width * ratio);
    contourCanvas.height = Math.round(height * ratio);
    contourContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    contourContext.clearRect(0, 0, width, height);
    contourContext.fillStyle = window.cssColor("--text-faint");
    contourContext.globalAlpha = 0.28;

    lowestLoss = Infinity;
    const pixel = 1 / height; // one screen pixel in (u, v) units

    // Check every 2nd pixel. A pixel is "on a line" if it's within
    // ~0.7 px of a contour level. Dividing by the gradient's size keeps
    // lines the same thickness on steep and flat ground.
    for (let x = 0; x < width; x = x + 2) {
      for (let y = 0; y < height; y = y + 2) {
        const u = x * pixel;
        const v = y * pixel;
        const value = loss(u, v);
        if (value < lowestLoss) {
          lowestLoss = value;
        }
        const level = value / CONTOUR_SPACING;
        const offLevel = Math.abs(level - Math.round(level)) * CONTOUR_SPACING;
        const g = gradient(u, v);
        const steepness = Math.sqrt(g[0] * g[0] + g[1] * g[1]) * pixel; // loss change per pixel
        if (steepness > 0 && offLevel / steepness < 0.7) {
          contourContext.fillRect(x, y, 1.3, 1.3);
        }
      }
    }
    contourContext.globalAlpha = 1;
  }

  // ======================================================
  // C. The ball
  // ======================================================

  const MOMENTUM = 0.92;
  const LEARNING_RATE = 0.00004;
  const MAX_SPEED = 0.005;       // in (u, v) units per frame
  const NOISE = 0.00008;         // the "stochastic" in SGD

  let ball = { u: 0, v: 0 };
  let velocity = [0, 0];
  let trail = [];
  let stepCount = 0;
  let stillFrames = 0;           // frames in a row the ball has barely moved
  let restFrames = 0;            // frames spent resting after settling
  let fade = 0;                  // 0 → 1 fade-in after each restart

  function restartBall() {
    ball = { u: randomBetween(0.05, width / height - 0.05), v: randomBetween(0.05, 0.95) };
    velocity = [0, 0];
    trail = [];
    stepCount = 0;
    stillFrames = 0;
    restFrames = 0;
    fade = 0;
  }

  function updateBall() {
    if (fade < 1) {
      fade = Math.min(1, fade + 0.02);
    }

    // Resting in a minimum: wait, then start again somewhere new
    if (stillFrames > 90) {
      restFrames = restFrames + 1;
      if (restFrames > 150) {
        restartBall();
      }
      return;
    }

    const g = gradient(ball.u, ball.v);
    velocity[0] = MOMENTUM * velocity[0] - LEARNING_RATE * g[0] + (Math.random() - 0.5) * NOISE;
    velocity[1] = MOMENTUM * velocity[1] - LEARNING_RATE * g[1] + (Math.random() - 0.5) * NOISE;

    // Speed limit, so steep wells don't fling it across the screen
    const speed = Math.sqrt(velocity[0] * velocity[0] + velocity[1] * velocity[1]);
    if (speed > MAX_SPEED) {
      velocity[0] = velocity[0] / speed * MAX_SPEED;
      velocity[1] = velocity[1] / speed * MAX_SPEED;
    }

    ball.u = ball.u + velocity[0];
    ball.v = ball.v + velocity[1];

    // Keep it on screen
    ball.u = Math.min(Math.max(ball.u, 0), width / height);
    ball.v = Math.min(Math.max(ball.v, 0), 1);

    stepCount = stepCount + 1;
    trail.push([ball.u * height, ball.v * height]);
    if (trail.length > 400) {
      trail.shift();
    }

    if (speed < 0.00015) {
      stillFrames = stillFrames + 1;
    } else {
      stillFrames = 0;
    }
  }

  // ======================================================
  // D. Drawing + loop
  // ======================================================

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return [
      parseInt(clean.substring(0, 2), 16),
      parseInt(clean.substring(2, 4), 16),
      parseInt(clean.substring(4, 6), 16)
    ];
  }

  let accent = [180, 83, 42];
  let faintText = "#8a847b";

  function readColours() {
    accent = hexToRgb(window.cssColor("--accent"));
    faintText = window.cssColor("--text-faint");
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    context.drawImage(contourCanvas, 0, 0, width, height);

    // Trail: older points fainter and thinner
    context.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const age = i / trail.length; // 0 = oldest, 1 = newest
      context.strokeStyle = "rgba(" + accent[0] + "," + accent[1] + "," + accent[2] + "," + (age * 0.22 * fade).toFixed(3) + ")";
      context.lineWidth = 0.5 + age * 0.8;
      context.beginPath();
      context.moveTo(trail[i - 1][0], trail[i - 1][1]);
      context.lineTo(trail[i][0], trail[i][1]);
      context.stroke();
    }

    // The ball
    const x = ball.u * height;
    const y = ball.v * height;
    context.beginPath();
    context.arc(x, y, 3, 0, Math.PI * 2);
    context.fillStyle = "rgba(" + accent[0] + "," + accent[1] + "," + accent[2] + "," + (0.45 * fade).toFixed(3) + ")";
    context.fill();

    // Label: loss above the lowest point found + step count
    context.globalAlpha = 0.4 * fade;
    context.fillStyle = faintText;
    context.font = "10px 'JetBrains Mono', monospace";
    // max(0, …) so the label never shows a negative or "-0.000"
    const shownLoss = Math.max(0, loss(ball.u, ball.v) - lowestLoss);
    context.fillText("loss " + shownLoss.toFixed(3) + " · step " + stepCount, x + 8, y - 6);
    context.globalAlpha = 1;
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    makeLandscape();
    drawContours();
    restartBall();
  }

  // Redrawing contours is slow, so wait until the resizing stops.
  // Only react to width changes: on phones the height changes every time
  // the address bar slides in or out while scrolling.
  let resizeTimer = null;
  window.addEventListener("resize", function () {
    if (window.innerWidth === width) {
      return;
    }
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  });

  window.addEventListener("themechange", function () {
    readColours();
    drawContours();
  });

  function frame() {
    if (!document.hidden) {
      updateBall();
      draw();
    }
    requestAnimationFrame(frame);
  }

  readColours();
  resize();

  if (window.prefersReducedMotion()) {
    // Just the map, no rolling ball
    context.clearRect(0, 0, width, height);
    context.drawImage(contourCanvas, 0, 0, width, height);
  } else {
    requestAnimationFrame(frame);
  }
})();
