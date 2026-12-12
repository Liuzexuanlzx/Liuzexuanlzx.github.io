document.documentElement.classList.add("js");

const body = document.body;
const header = document.querySelector("[data-header]");
const navToggle = document.querySelector("[data-nav-toggle]");
const nav = document.querySelector("[data-nav]");
const page = body.dataset.page || "home";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;

const closeMenu = () => {
  body.classList.remove("menu-open");
  navToggle?.setAttribute("aria-expanded", "false");
};

navToggle?.addEventListener("click", () => {
  const isOpen = body.classList.toggle("menu-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 900) closeMenu();
});

const updateHeader = () => header?.classList.toggle("is-scrolled", window.scrollY > 16);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

const revealItems = document.querySelectorAll("[data-reveal]");
if (reduceMotion || !("IntersectionObserver" in window)) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -5% 0px" }
  );
  revealItems.forEach((item) => revealObserver.observe(item));
}

if (finePointer && !reduceMotion) {
  let pointerFrame = null;
  window.addEventListener("pointermove", (event) => {
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      document.documentElement.style.setProperty("--parallax-x", `${(-x * 12).toFixed(2)}px`);
      document.documentElement.style.setProperty("--parallax-y", `${(-y * 8).toFixed(2)}px`);
      pointerFrame = null;
    });
  });
}

const canvas = document.querySelector("[data-water-canvas]");

if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d", { alpha: true });
  const configs = {
    home: { count: 54, mode: "rise", opacity: 0.48, color: [151, 232, 249], speed: 0.24 },
    research: { count: 46, mode: "constellation", opacity: 0.34, color: [134, 223, 249], speed: 0.13 },
    work: { count: 40, mode: "drift", opacity: 0.28, color: [143, 239, 228], speed: 0.16 },
    journey: { count: 34, mode: "rise", opacity: 0.3, color: [183, 225, 249], speed: 0.15 },
    contact: { count: 48, mode: "rain", opacity: 0.22, color: [205, 242, 252], speed: 0.52 }
  };
  const config = configs[page] || configs.home;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let ripples = [];
  let lastTime = performance.now();

  const random = (min, max) => min + Math.random() * (max - min);

  class Particle {
    constructor(initial = false) {
      this.reset(initial);
    }

    reset(initial = false) {
      this.x = Math.random() * width;
      this.y = initial ? Math.random() * height : height + random(10, 120);
      this.radius = random(0.35, 1.8);
      this.alpha = random(0.12, config.opacity);
      this.drift = random(0.004, 0.022);
      this.phase = Math.random() * Math.PI * 2;
      this.speed = random(0.55, 1.35);
      this.length = random(7, 24);
      if (config.mode === "constellation") {
        this.y = Math.random() * height;
        this.vx = random(-0.05, 0.05);
        this.vy = random(-0.035, 0.035);
      }
      if (config.mode === "drift") {
        this.y = Math.random() * height;
        this.vx = random(0.06, 0.2);
        this.vy = random(-0.025, 0.025);
      }
      if (config.mode === "rain") {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.length = random(12, 42);
      }
    }

    update(dt, time) {
      if (config.mode === "constellation") {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.x < -20) this.x = width + 20;
        if (this.x > width + 20) this.x = -20;
        if (this.y < -20) this.y = height + 20;
        if (this.y > height + 20) this.y = -20;
      } else if (config.mode === "drift") {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.x > width + 20) this.x = -20;
      } else if (config.mode === "rain") {
        this.y += (0.12 + this.speed * 0.12) * dt;
        this.x += 0.02 * dt;
        if (this.y > height + this.length) this.reset(false);
      } else {
        this.y -= this.speed * config.speed * dt;
        this.x += Math.sin(time * this.drift + this.phase) * 0.16;
        if (this.y < -20) this.reset(false);
      }
    }

    draw() {
      const [r, g, b] = config.color;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${this.alpha})`;
      if (config.mode === "rain") {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${this.alpha})`;
        ctx.lineWidth = 0.65;
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x - 0.7, this.y + this.length);
        ctx.stroke();
      } else {
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mobileScale = width < 700 ? 0.58 : 1;
    const count = Math.max(18, Math.round(config.count * mobileScale));
    particles = Array.from({ length: count }, () => new Particle(true));
  };

  const drawConnections = () => {
    if (config.mode !== "constellation") return;
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const a = particles[i];
        const b = particles[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance > 112) continue;
        const alpha = (1 - distance / 112) * 0.08;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(126, 232, 255, ${alpha})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
  };

  const drawRipples = (dt) => {
    ripples = ripples.filter((ripple) => ripple.alpha > 0.01);
    ripples.forEach((ripple) => {
      ripple.radius += 0.34 * dt;
      ripple.alpha *= 0.985;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(178, 241, 255, ${ripple.alpha})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });
  };

  const draw = (time) => {
    const dt = Math.min((time - lastTime) / 16.67, 2.2);
    lastTime = time;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "screen";
    particles.forEach((particle) => {
      particle.update(dt, time * 0.001);
      particle.draw();
    });
    drawConnections();
    drawRipples(dt);
    requestAnimationFrame(draw);
  };

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("pointerdown", (event) => {
    ripples.push({ x: event.clientX, y: event.clientY, radius: 2, alpha: 0.32 });
    if (ripples.length > 6) ripples.shift();
  });
  resize();
  requestAnimationFrame(draw);
}

const year = document.querySelector("[data-year]");
if (year) year.textContent = new Date().getFullYear();
