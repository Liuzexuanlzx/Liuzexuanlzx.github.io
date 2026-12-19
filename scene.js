(() => {
  const scene = document.querySelector("#scene");
  const image = scene.querySelector(".scene-image");
  const canvas = scene.querySelector(".scene-effects");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const sky = scene.querySelector(".sky");
  const lake = scene.querySelector(".water");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  let width, height, horizon, artWidth, artLeft, scale;
  let frame = 0;
  let waves = [];
  let star;
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0, depthFrame = 0;

  function depthMove() {
    currentX += (targetX - currentX) * .075;
    currentY += (targetY - currentY) * .075;
    scene.style.setProperty("--tilt-x", `${(-currentY * .48).toFixed(3)}deg`);
    scene.style.setProperty("--tilt-y", `${(currentX * .76).toFixed(3)}deg`);
    scene.style.setProperty("--drift-x", `${(-currentX * 5.6).toFixed(2)}px`);
    scene.style.setProperty("--drift-y", `${(-currentY * 3.8).toFixed(2)}px`);
    scene.style.setProperty("--light-x", `${50 + currentX * 15}%`);
    scene.style.setProperty("--light-y", `${35 + currentY * 12}%`);
    if (Math.abs(targetX - currentX) + Math.abs(targetY - currentY) > .008) {
      depthFrame = requestAnimationFrame(depthMove);
    } else {
      depthFrame = 0;
    }
  }

  function moveDepth(event) {
    if (reduced.matches || !finePointer.matches || event.pointerType !== "mouse") return;
    const box = scene.getBoundingClientRect();
    targetX = clamp(((event.clientX - box.left) / box.width - .5) * 2, -1, 1);
    targetY = clamp(((event.clientY - box.top) / box.height - .5) * 2, -1, 1);
    if (!depthFrame) depthFrame = requestAnimationFrame(depthMove);
  }

  function resetDepth() {
    targetX = targetY = 0;
    if (!depthFrame && (Math.abs(currentX) + Math.abs(currentY) > .008)) {
      depthFrame = requestAnimationFrame(depthMove);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    waves = [];
    star = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function fit() {
    stop();
    sky.hidden = lake.hidden = reduced.matches || !image.naturalWidth;
    if (sky.hidden) return;
    const box = scene.getBoundingClientRect();
    scale = Math.min(devicePixelRatio || 1, 2);
    width = canvas.width = Math.round(box.width * scale);
    height = canvas.height = Math.round(box.height * scale);
    horizon = Math.round(height * sky.getBoundingClientRect().height / box.height);
    // Keep the water and the silhouette aligned with the portrait crop.
    artWidth = height * image.naturalWidth / image.naturalHeight;
    artLeft = (width - artWidth) * .625;
  }

  function ripple(x, y) {
    const figure = width * .625;
    const feet = height * .697;
    if (Math.abs(x - figure) < artWidth * .022 && y < feet) y = feet;
    y = Math.max(y, horizon + height * .015);

    const depth = (y - horizon) / (height - horizon);
    const reach = Math.min(width * .28, artWidth * (.053 + depth * .155));
    const aspect = .095 + .19 * depth;
    const left = Math.floor(x - reach * 1.2);
    const top = Math.max(horizon, Math.floor(y - reach * aspect * 1.2));
    const patch = document.createElement("canvas");
    const w = patch.width = Math.ceil(reach * 2.4);
    const h = patch.height = Math.ceil(y - top + reach * aspect * 1.4);
    const layer = patch.getContext("2d");
    const crest = layer.createImageData(w, h);
    const trough = layer.createImageData(w, h);
    const distance = new Float32Array(w * h);
    const strength = new Float32Array(w * h);

    // Project a travelling wave onto the lake plane. A little unevenness
    // follows the horizontal brushwork; the boy stays in front of the water.
    for (let i = 0; i < distance.length; i++) {
      const px = left + i % w;
      const py = top + Math.floor(i / w);
      const dx = px - x;
      const dy = py - y;
      const perspective = 1 + .6 * dy / (y - horizon + height * .12);
      const grain = Math.sin(px * 70 / reach + py * .8 / scale) * .33
                  + Math.sin(px * 23 / reach - py * 1.3 / scale) * .67;
      const v = dy / (reach * aspect);
      const r = Math.hypot(dx / reach, v + grain * .021) / perspective;
      distance[i] = r;
      const edge = smooth((py - horizon) / (height * .018));
      const mask = Math.max(smooth((py - feet) / (height * .009)),
        smooth((Math.abs(px - figure) / artWidth - .022) / .006));
      const slope = (.37 * dx / reach + v) / Math.max(r, .07);
      strength[i] = 305 * slope * mask * edge * (.81 + .19 * grain);
    }

    // Two oppositely displaced samples of the original reflection. Alpha
    // masks interpolate the shift without reading pixels from a file:// image.
    const shift = height * (.004 + .007 * depth);
    function reflect(mask, offset, tint) {
      layer.putImageData(mask, 0, 0);
      layer.globalCompositeOperation = "source-in";
      layer.drawImage(image, artLeft - left + offset * .4, offset - top, artWidth, height);
      layer.globalCompositeOperation = "source-atop";
      layer.fillStyle = tint;
      layer.fillRect(0, 0, w, h);
      ctx.drawImage(patch, left, top);
    }

    const start = performance.now();
    return now => {
      const t = clamp((now - start) / (1300 + 500 * depth));
      if (t >= 1) return false;
      const radius = .018 + .94 * (1 - (1 - t) ** 1.25);
      const amplitude = smooth(t / .055) * (1 - t) ** 1.26;
      const wavelength = .078 + t * .04;
      for (let i = 0; i < distance.length; i++) {
        const u = (distance[i] - radius) / wavelength;
        const packet = u < -3 || u > 1.6 ? 0 :
          Math.sin(u * 3.7) * Math.exp(-u * u * (u < 0 ? .65 : 1.65));
        const a = packet * strength[i] * amplitude;
        crest.data[4 * i + 3] = a;
        trough.data[4 * i + 3] = -a;
      }
      reflect(crest, shift, "rgba(250, 254, 255, .36)");
      reflect(trough, -shift, "rgba(27, 91, 156, .19)");
      return true;
    };
  }

  function shootingStar(x, y) {
    const start = performance.now();
    const duration = 650 + Math.random() * 130;
    const dx = height * (.39 + Math.random() * .12);
    const dy = dx * (.28 + Math.random() * .17);
    const centerX = clamp(x, dx * .53, width - dx * .55);
    // Leave clear sky between the trail, the cloud banks and the ridgeline.
    const limit = (centerX - artLeft) / artWidth > .77 ? .17 : .32;
    const centerY = clamp(y, dy * .5 + height * .035, height * limit);
    const size = Math.max(scale * .9, height / 470);
    return now => {
      const t = clamp((now - start) / duration);
      if (t >= 1) return false;
      const head = smooth(t / .23) * smooth((.86 - t) / .5);
      const tail = smooth(t / .39) * smooth((1 - t) / .63);
      const px = centerX - dx * (t - .5);
      const py = centerY + dy * (t - .5);
      const length = Math.min(t, .42) * (1 - .4 * t);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-Math.atan2(dy, dx));
      const end = Math.hypot(dx, dy) * length;
      const trail = ctx.createLinearGradient(0, 0, end, 0);
      trail.addColorStop(0, "rgba(255, 253, 240, .92)");
      trail.addColorStop(.31, "rgba(221, 249, 255, .5)");
      trail.addColorStop(1, "rgba(175, 222, 255, 0)");
      ctx.fillStyle = trail;
      ctx.globalAlpha = tail;
      ctx.beginPath();
      ctx.moveTo(0, -.75 * size);
      ctx.lineTo(end, 0);
      ctx.lineTo(0, .75 * size);
      ctx.fill();

      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 6);
      light.addColorStop(0, "#fffef0");
      light.addColorStop(.16, "rgba(255, 255, 246, .9)");
      light.addColorStop(.36, "rgba(198, 245, 255, .35)");
      light.addColorStop(1, "rgba(174, 228, 255, 0)");
      ctx.globalAlpha = head;
      ctx.fillStyle = light;
      ctx.fillRect(-6 * size, -6 * size, 12 * size, 12 * size);
      ctx.restore();
      return true;
    };
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    if (star && !star(now)) star = null;
    waves = waves.filter(drawWave => drawWave(now));
    frame = star || waves.length ? requestAnimationFrame(draw) : 0;
  }

  function activate(event) {
    if (reduced.matches || !image.naturalWidth) return;
    const box = scene.getBoundingClientRect();
    const water = event.currentTarget === lake;
    const x = event.detail ? (event.clientX - box.left) * width / box.width : width * .42;
    const y = event.detail ? (event.clientY - box.top) * height / box.height : height * (water ? .8 : .19);
    if (water) {
      if (waves.length >= 3) waves.shift();
      waves.push(ripple(x, y));
    } else if (!star) {
      star = shootingStar(x, y);
    }
    if (!frame) frame = requestAnimationFrame(draw);
  }

  sky.addEventListener("click", activate);
  lake.addEventListener("click", activate);
  scene.addEventListener("pointermove", moveDepth, { passive: true });
  scene.addEventListener("pointerleave", resetDepth, { passive: true });
  image.addEventListener("load", fit);
  reduced.addEventListener("change", () => {
    if (reduced.matches) resetDepth();
    fit();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  new ResizeObserver(fit).observe(scene);
  fit();
})();
