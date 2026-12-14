// Read in either direction. Every strand has the same number of samples:
// a water contour, a path through a runner's joints and a vibrating string.
(() => {
  const section = document.querySelector('.chapters');
  const panel = section.querySelector('.illustration');
  const canvas = panel.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.ResizeObserver || !window.IntersectionObserver) return;

  const links = [...panel.querySelectorAll('a')];
  const articles = links.map(link => document.querySelector(link.hash));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, exp, PI } = Math;
  const tau = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const bell = x => exp(-x * x);
  const clamp = t => Math.min(1, Math.max(0, t));
  const ease = t => t * t * (3 - 2 * t);
  const rows = 61, steps = 180;

  // The leading foot, both arms and the spine share their end points.
  // Trace the limbs back to the torso so a contour can stay continuous.
  function pose(z) {
    const lag = 1 - z;
    const x = 492 - lag * 238;
    const y = 383 + 14 * sin(lag * 6);
    const offset = ([a, b], angle, length) => [a + length * sin(angle), b + length * cos(angle)];
    const hip = [x, y];
    const shoulder = offset(hip, 2.83, 172);
    const head = offset(shoulder, 2.79, 80);
    const knee = offset(hip, 1.23 - 1.35 * lag, 144);
    const ankle = offset(knee, -0.38 + 1.1 * lag, 143);
    const toe = offset(ankle, 1.21 + 0.55 * lag, 59);
    const backKnee = offset(hip, -0.74 + 1.8 * lag, 144);
    const heel = offset(backKnee, -1.85 + 1.4 * lag, 143);
    const foot = offset(heel, -0.43 + 1.75 * lag, 59);
    const elbow = offset(shoulder, 0.72 - 1.4 * lag, 109);
    const hand = offset(elbow, 2.32 - 1.75 * lag, 115);
    const backElbow = offset(shoulder, -1.38 + 1.52 * lag, 109);
    const fist = offset(backElbow, 0.57 + 1.21 * lag, 115);
    return {
      path: [foot, heel, backKnee, hip, shoulder, backElbow, fist, backElbow,
        shoulder, head, shoulder, elbow, hand, elbow, shoulder, hip, knee, ankle, toe]
    };
  }

  // Fixed geometry is built once, only when the work is about to enter view.
  function geometry() {
    return Array.from({ length: rows }, (_, row) => {
      const z = row / (rows - 1);
      const body = pose(z);
      const points = new Float32Array((steps + 1) * 6);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, j = i * 6;
        const crest = bell((u - .62 + .36 * z) / .17) * bell((z - .42) / .37);
        points[j] = 15 + 970 * u - 55 * crest;
        points[j + 1] = 366 + 239 * z - 269 * crest + 47 * sin(12 * u + z * 6)
          + 35 * cos(7 * u - 12 * z) + 16 * sin(24 * u + 19 * z);
        const segment = Math.min(17, Math.floor(i / 10));
        const a = body.path[segment], b = body.path[segment + 1], t = i / 10 - segment;
        points[j + 2] = mix(a[0], b[0], t);
        points[j + 3] = mix(a[1], b[1], t);
        points[j + 4] = 15 + 970 * u;
        points[j + 5] = 364 + sin(u * PI) * (151 * cos(10 * u - z * 4)
          + 96 * sin(18 * u + z * 4) + 54 * cos(7 * u + z * 5) + 17 * sin(42 * u - z * 2));
      }
      return { ...body, points, z };
    });
  }

  function circle(x, y, r, fill, stroke, line = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = line; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  // Shared star chart, restored with one blit per frame.
  const sky = document.createElement('canvas');
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1620 / w, 1280 / h);
    canvas.width = sky.width = Math.round(w * scale);
    canvas.height = sky.height = Math.round(h * scale);
    const unit = Math.min(canvas.width / 1000, canvas.height / 740);
    ctx.setTransform(unit, 0, 0, unit, (canvas.width - unit * 1000) / 2, (canvas.height - unit * 740) / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    const glow = ctx.createRadialGradient(501, 342, 12, 501, 342, 360);
    glow.addColorStop(0, '#283d55');
    glow.addColorStop(1, '#141618');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1000, 740);
    let seed = 27;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    ctx.fillStyle = '#b6d5fa';
    for (let i = 0; i < 1550; i++) {
      const x = 950 * random() + 25, y = 666 * random() + 37;
      const size = 0.8 + random() ** 5 * 3;
      ctx.globalAlpha = sin(x * PI / 1000) * sin(y * PI / 740) * random();
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
    circle(500, 354, 287, null, '#a4caff3b', 1.4);
    for (let i = 0; i < 144; i++) {
      const a = tau * i / 144, r = i % 6 ? 299 : 308;
      ctx.beginPath(); ctx.moveTo(500 + 294 * cos(a), 354 + 294 * sin(a));
      ctx.lineTo(500 + r * cos(a), 354 + r * sin(a));
      ctx.strokeStyle = i % 6 ? '#9fceff42' : '#cfe6ffab';
      ctx.stroke();
    }
    sky.getContext('2d').drawImage(canvas, 0, 0);
  }

  let strands;
  function draw(position) {
    const stage = position > 1 ? 1 : 0;
    const t = position - stage;
    const body = 1 - Math.abs(1 - position);
    const water = Math.max(0, 1 - position);
    const sound = Math.max(0, position - 1);
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(sky, 0, 0);
    ctx.restore();
    if (water) {
      ctx.globalAlpha = water;
      const light = ctx.createLinearGradient(0, 142, 0, 373);
      light.addColorStop(0, '#e4f5ff'); light.addColorStop(1, '#638abb');
      circle(612, 258, 116 * water, light);
      circle(612, 258, 130 * water, null, '#dceeff99', 1.3);
    }
    if (sound) {
      ctx.globalAlpha = sound;
      ctx.strokeStyle = '#88b8e680';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const x = 20 + 8 * i;
        const h = 4 + sin(PI * i / 120) ** 2 * (16 + 212 * cos(i * .23) ** 8 * cos(i * .89) ** 2);
        ctx.moveTo(x, 364 - h); ctx.lineTo(x, 364 + h);
      }
      ctx.stroke();
    }

    for (let row = 0; row < rows; row++) {
      const { points, z } = strands[row];
      const f = ease(clamp(t + (z - .5) * .48 * sin(PI * t)));
      const major = row % 10 === 0;
      const lead = row === rows - 1;
      const opacity = lead ? 1 : major ? .14 + .6 * z : .035 + .065 * z;
      ctx.globalAlpha = mix(major ? 1 : .62, opacity, body);
      ctx.beginPath();
      const offset = stage * 2;
      for (let j = offset; j < points.length; j += 6) {
        ctx.lineTo(mix(points[j], points[j + 2], f), mix(points[j + 1], points[j + 3], f));
      }
      ctx.lineWidth = lead ? 2 + 5 * body : major ? 2.6 : 1.25;
      ctx.strokeStyle = major ? '#e3f3ff' : '#91c2ee';
      ctx.stroke();
      if (water) {
        ctx.globalAlpha = water ** 11;
        ctx.lineTo(985, 707); ctx.lineTo(15, 707);
        ctx.fillStyle = row < 30 ? '#1f3247' : row < 48 ? '#1b2939' : '#16212f';
        ctx.fill();
        ctx.globalAlpha = water ** 2;
        ctx.fillStyle = '#d2eaff';
        for (let j = 0; j < points.length; j += 18) {
          const spray = (row * 41 + j * 47) % 29;
          const x = mix(points[j], points[j + 2], f), y = mix(points[j + 1], points[j + 3], f);
          ctx.fillRect(x, y, 2, 2);
          if (spray < 12) ctx.fillRect(x - spray, y - spray * 3.1, 1.5, 1.5);
        }
      }
      if (major && body > 0) {
        // Keep each marker on its own strand throughout the transformation.
        ctx.globalAlpha = body ** 2 * opacity;
        const color = lead ? '#e5f5ff' : '#98c8f2';
        for (const joint of [0, 1, 2, 3, 4, 5, 6, 9, 11, 12, 16, 17, 18]) {
          const j = joint * 60 + offset;
          const x = mix(points[j], points[j + 2], f), y = mix(points[j + 1], points[j + 3], f);
          const radius = joint === 9 ? 36 : lead ? 11 : 5;
          circle(x, y, radius * body, '#162331', color, lead ? 4 : 2);
        }
      }
    }
    ctx.globalAlpha = 1;
    const fade = ctx.createLinearGradient(0, 0, 0, 740);
    fade.addColorStop(0, '#14161800'); fade.addColorStop(.76, '#14161800'); fade.addColorStop(.95, '#141618');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, 1000, 740);
    const edges = ctx.createLinearGradient(0, 0, 1000, 0);
    edges.addColorStop(0, '#141618'); edges.addColorStop(.12, '#14161800');
    edges.addColorStop(.88, '#14161800'); edges.addColorStop(1, '#141618');
    ctx.fillStyle = edges; ctx.fillRect(0, 0, 1000, 740);
  }

  // Measure on layout changes only. No forced scrolling or perpetual render loop.
  let frame, active = false, dirty = true, ranges, previous = -1, index = -1;
  function update() {
    frame = 0;
    if (!active || document.hidden) return;
    if (dirty) {
      dirty = false;
      const tops = articles.map(a => a.getBoundingClientRect().top + scrollY);
      const inset = parseFloat(getComputedStyle(articles[0]).scrollMarginTop);
      const finish = Math.max(inset + 12, innerHeight * .26);
      ranges = tops.slice(1).map((top, i) => {
        // Keep a resting interval on tall displays and when opening deep links.
        const from = Math.max(top - innerHeight * .8, tops[i] - inset + 64);
        const to = Math.max(from + 1, top - finish);
        return { from, to };
      });
      if (!strands) strands = geometry();
      resize();
      previous = -1;
    }
    const step = ({ from, to }) => clamp((scrollY - from) / (to - from));
    const progress = step(ranges[0]) + step(ranges[1]);
    const current = Math.round(progress);
    if (current !== index) {
      if (index >= 0) links[index].removeAttribute('aria-current');
      links[current].setAttribute('aria-current', 'location');
      index = current;
    }
    const position = reduce.matches ? current : progress;
    if (position === previous) return;
    previous = position;
    panel.style.setProperty('--progress', (position + 1) / 3);
    draw(position);
  }
  function queue() {
    if (!frame && active && !document.hidden) frame = requestAnimationFrame(update);
  }
  function measure() { dirty = true; queue(); }
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) measure();
  }, { rootMargin: '250px 0px' }).observe(section);
  const layout = new ResizeObserver(measure);
  for (const node of [document.body, canvas, ...articles]) layout.observe(node);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', queue, { passive: true });
  // Native focus scrolling can leave a tall link partly under the stacked drawing.
  section.addEventListener('focusin', event => {
    const target = event.target;
    if (!target.closest('article') || !target.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return;
      const art = panel.getBoundingClientRect();
      const item = target.getBoundingClientRect();
      if (art.right > item.left && art.left < item.right &&
          art.bottom > item.top && art.top < item.bottom) {
        window.scrollBy({ top: item.top - art.bottom - 8, behavior: 'instant' });
      }
    });
  });
  document.addEventListener('visibilitychange', measure);
  reduce.addEventListener('change', queue);
  panel.hidden = false;
  section.classList.add('illustrated');
})();
