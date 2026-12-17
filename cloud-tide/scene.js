(() => {
  const scene = document.querySelector('#scene');
  if (!scene || !window.matchMedia) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let played = false;
  const play = () => {
    if (!played && !reduced.matches) {
      played = true;
      scene.dataset.play = '';
    }
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        play();
      }
    }, { threshold: .3 });
    observer.observe(scene);
  } else {
    play();
  }
  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0, previous = 0;
  const set = () => {
    scene.style.setProperty('--u', x.toFixed(3));
    scene.style.setProperty('--v', y.toFixed(3));
  };
  const tick = (now) => {
    const amount = 1 - Math.exp(-Math.max(1, now - previous) / 95);
    previous = now;
    x += (targetX - x) * amount;
    y += (targetY - y) * amount;
    set();
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .006) {
      frame = requestAnimationFrame(tick);
    } else {
      x = targetX; y = targetY; frame = 0; set();
    }
  };
  const update = () => {
    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  scene.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    const { left, top, width, height } = scene.getBoundingClientRect();
    targetX = 2 * (event.clientX - left) / width - 1;
    targetY = 2 * (event.clientY - top) / height - 1;
    update();
  }, { passive: true });
  scene.addEventListener('pointerleave', () => { targetX = targetY = 0; if (frame || x || y) update(); });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      cancelAnimationFrame(frame);
      frame = 0; targetX = targetY = x = y = 0; set();
      delete scene.dataset.play;
    }
  });
})();
