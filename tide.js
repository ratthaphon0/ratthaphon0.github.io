// Tide study for Matchanu. All three sketches use equations, not live sensor data.
// You found the source. Want to see a fourth sketch?
// Back on the page, press the buttons under my name, out and back:
// Water → Motion → Sound → Motion → Water
// The scroll-driven drawings live next door in chapters.js.
(() => {
  const canvas = document.querySelector('#tide');
  const panel = document.querySelector('.tide-controls');
  const pen = canvas.getContext('2d', { alpha: false });
  if (!pen || !window.IntersectionObserver || !window.ResizeObserver) return;

  // This renderer has no DOM dependencies. Both the foreground and workers
  // use exactly the same projection, resolution and deterministic spray.
  function makeSea(canvas, sky) {
    const width = 1080, height = 680;
    const pen = canvas.getContext('2d', { alpha: false });
    const { sin, cos, exp, PI } = Math;
    const turn = PI * 2;
    const bell = x => exp(-x * x);
    let seed;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function drawSky() {
      const ctx = sky.getContext('2d');
      const x = 733, y = 232, r = 119;
      seed = 27;
      ctx.scale(sky.width / width, sky.height / height);
      ctx.fillStyle = '#141618';
      ctx.fillRect(0, 0, width, height);
      const air = ctx.createRadialGradient(x, y, r, x, y + 90, 485);
      air.addColorStop(0, '#2a3c50');
      air.addColorStop(1, '#141618');
      ctx.fillStyle = air;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#d9f0ff';
      for (let i = 0; i < 1600; i++) {
        const size = 0.4 + 1.65 * random() ** 5;
        ctx.globalAlpha = 0.08 + random() ** 3 * 0.74;
        ctx.fillRect(random() * width, random() * 500, size, size);
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#b2d7ff80';
      ctx.beginPath();
      ctx.arc(0, 0, 155, 0, turn);
      ctx.stroke();
      for (let i = 0; i < 120; i++) {
        ctx.rotate(turn / 120);
        ctx.fillStyle = i % 5 ? '#b2d7ff80' : '#deefff';
        ctx.fillRect(0, -159, 0.9, i % 5 ? -3 : -9);
      }
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, turn);
      ctx.clip();
      const light = ctx.createLinearGradient(-70, -112, 90, 78);
      light.addColorStop(0, '#f3f8fe');
      light.addColorStop(0.7, '#adcfed');
      light.addColorStop(1, '#759fcd');
      ctx.fillStyle = light;
      ctx.fillRect(-r, -r, 2*r, 2*r);
      ctx.fillStyle = '#1c375d';
      for (let i = 0; i < 54000; i++) {
        const u = (random() * 2 - 1) * r;
        const v = (random() * 2 - 1) * r;
        ctx.globalAlpha = random() * (0.1 + (v + r) / 850);
        ctx.fillRect(u, v, 1.1, 1.1);
      }
      ctx.restore();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = '#accdee9c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 303, 62, 0, -1.14, PI + 1.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(303 * cos(-0.6), 62 * sin(-0.6), 4, 0, turn);
      ctx.fill();
    }

    let wash;
    function resize(w) {
      if (!w || (wash && w === canvas.width)) return;
      sky.width = canvas.width = w;
      sky.height = canvas.height = Math.round(w * height / width);
      pen.setTransform(w / width, 0, 0, canvas.height / height, 0, 0);
      drawSky();
      wash = pen.createLinearGradient(0, 0, 0, height);
      wash.addColorStop(0.67, '#14161800');
      wash.addColorStop(0.98, '#141618');
    }

    // Project ribbons from the horizon towards the viewer. Each nearer
    // cross-section occludes the previous one, including its crest and spray.
    const columns = 241;
    const points = new Float32Array(2 * columns);
    // Fixed geometry and spray are shared by all frames. Factor the phases
    // with sin(a+b) so the inner loop only needs one moving Gaussian.
    const frontShape = new Float64Array(columns);
    seed = 929;
    const ribbons = Array.from({ length: 129 }, (_, row) => {
      const z = row / 128;
      const peak = bell((z - 0.39) * 4.6);
      const front = bell((z - 0.78) * 6);
      const shape = new Float64Array(columns * 5);
      const spray = new Float64Array(columns * 2);
      for (let i = 0; i < columns; i++) {
        const u = 4.7 * i - 23;
        const a = u / 105 + 8 * z;
        const b = u / 68 - 13 * z;
        const c = u / 34 + 18 * z;
        shape[5 * i] = 48 * sin(a);
        shape[5 * i + 1] = 48 * cos(a);
        shape[5 * i + 2] = 18 * sin(b) + 8 * sin(c);
        shape[5 * i + 3] = 18 * cos(b) + 8 * cos(c);
        shape[5 * i + 4] = Math.hypot(u - 600, (z - 0.5) * 860);
      }
      for (let i = row % 2; i < 240; i += 2) {
        spray[2 * i] = random() * 1.9 + 0.5;
        if (row > 24 && row < 92 && i > 70) spray[2 * i + 1] = random() ** 3;
      }
      return {
        z, peak, front, shape, spray,
        bend: 77 * peak * sin(7 * z - 1.2),
        alpha: (0.24 + 0.67 * peak + 0.32 * front) * (0.5 + 0.4 * sin(row * 0.22) ** 2)
      };
    });

    function background() {
      pen.drawImage(sky, 0, 0, width, height);
    }

    function water(time, age) {
      background();
      const ripple = age < 2.8 ? 1 - age / 2.8 : 0;
      const drift = 28 * sin(time * 0.7);
      const heightScale = 245 + 20 * sin(time * 1.2);
      const s1 = sin(0.54 * time), c1 = cos(0.54 * time);
      const s2 = sin(time), c2 = cos(time);
      for (let i = 0; i < columns; i++) {
        frontShape[i] = 114 * bell((4.7 * i - 23 - 426 - drift) / 178);
      }
      for (let row = 0; row < ribbons.length; row++) {
        const { z, peak, front, shape, spray, bend, alpha } = ribbons[row];
        const center = 762 - 360 * z + drift;
        const base = 338 + 309 * z + 30 * sin(17 * z - time) + 14 * cos(25 * z + time);
        const crest = peak * heightScale;
        pen.beginPath();
        pen.moveTo(-15, height + 60);
        for (let i = 0, j = 0; i < columns; i++, j += 5) {
          const u = 4.7 * i - 23;
          const distance = u - center;
          const ridge = bell(distance / (distance < 0 ? 129 : 252));
          const swell = shape[j] * c1 - shape[j + 1] * s1
            + shape[j + 2] * c2 + shape[j + 3] * s2;
          let y = base - crest * ridge + swell - front * frontShape[i];
          if (ripple > 0) {
            const r = shape[j + 4] - age * 254;
            y += 58 * ripple * cos(r / 19) * bell(r / 74);
          }
          const x = u - bend * ridge;
          points[i * 2] = x;
          points[i * 2 + 1] = y;
          pen.lineTo(x, y);
        }
        pen.lineTo(width + 40, height + 60);
        pen.fillStyle = row < 44 ? '#203348' : row < 86 ? '#192a3d' : '#162231';
        pen.fill();
        pen.strokeStyle = row % 6 ? '#92bfec' : '#d8efff';
        pen.globalAlpha = alpha;
        pen.lineWidth = row % 6 ? 0.85 : 1.45;
        pen.stroke();
        pen.globalAlpha = 1;
        pen.fillStyle = '#e9f7ff';
        for (let i = 2 * (row % 2); i < 480; i += 4) {
          const x = points[i], y = points[i + 1];
          const size = spray[i], d = spray[i + 1];
          pen.fillRect(x, y, size, size);
          if (d) pen.fillRect(x - d * 17, y - d * 41, size * 0.67, size * 0.67);
        }
      }
      finish();
    }

    function finish() {
      pen.fillStyle = wash;
      pen.fillRect(0, 0, width, height);
    }

    return { resize, water, background, finish };
  }

  const sea = makeSea(canvas, document.createElement('canvas'));
  const { sin, cos, PI } = Math;
  const full = 2 * PI;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const play = panel.querySelector('.play');
  const drop = panel.querySelector('.drop');
  const choices = document.querySelector('.modes');
  const project = document.querySelector('.inspiration');
  let time = 0, pulse = -10, scene = 'water';
  let running = !motion.matches, visible = false, frame, last, next;

  // A walking figure drawn from joint angles. Older poses trace the movement.
  function movement(t, age) {
    const impulse = Math.max(0, 1 - age / 2.8);
    const pace = t * 4.2 + 2 * (1 - impulse);
    pen.save();
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (let i = 0; i < 18; i++) {
      pen.beginPath();
      pen.ellipse(664, 510, 84 + i * 27 + 50 * impulse, 10 + i * 5, -0.065, 0, full);
      pen.strokeStyle = 'rgba(150,196,241,' + (0.32 - i * 0.016) + ')';
      pen.stroke();
    }
    const offset = ([x,y], angle, length) => [x + sin(angle) * length, y + cos(angle) * length];
    for (let i = 36; i >= 0; i--) {
      const phase = pace - i * 0.18;
      const x = 719 - i * 12;
      const hip = [x, 337 - 8 * cos(phase * 2) - 28 * impulse];
      const neck = [x + 17, hip[1] - 120];
      const head = [x + 26, hip[1] - 157];
      const joints = [hip, neck];
      pen.globalAlpha = i === 0 ? 1 : (1 - i / 40) * (i % 6 ? 0.16 : 0.65);
      pen.strokeStyle = i ? '#9ac5ef' : '#e4f3ff';
      pen.lineWidth = i ? 1.45 : 5;
      pen.beginPath();
      pen.moveTo(...hip);
      pen.lineTo(...neck);
      pen.lineTo(...head);
      for (const side of [-1, 1]) {
        const swing = side * sin(phase);
        const flex = Math.max(0, side * cos(phase));
        const knee = offset(hip, 0.56 * swing + 0.21, 89);
        const ankle = offset(knee, 0.56 * swing - 0.14 - 0.93 * flex, 88);
        const elbow = offset(neck, -0.68 * swing - 0.19, 68);
        const wrist = offset(elbow, -0.68 * swing + 0.8, 65);
        pen.moveTo(...hip); pen.lineTo(...knee); pen.lineTo(...ankle);
        pen.lineTo(ankle[0] + 26, ankle[1] + flex * 12);
        pen.moveTo(...neck); pen.lineTo(...elbow); pen.lineTo(...wrist);
        joints.push(knee, ankle, elbow, wrist);
      }
      pen.stroke();
      pen.fillStyle = '#203348';
      pen.beginPath(); pen.arc(...head, 23, 0, full); pen.fill(); pen.stroke();
      if (i % 6 === 0) {
        pen.lineWidth = 2;
        for (const joint of joints) {
          pen.beginPath(); pen.arc(...joint, i ? 4 : 8, 0, full); pen.fill(); pen.stroke();
        }
      }
    }
    pen.restore();
  }

  // Harmonics share the ends of a string. A ripple excites the higher modes.
  function sound(t, age) {
    const impulse = Math.max(0, 1 - age / 2.8);
    pen.save();
    for (let i = 0; i < 88; i++) {
      const f = i / 87;
      const a = 138 * cos(t * 1.8 + f * 4);
      const b = 99 * sin(t * 2.4 + f * 5);
      const c = (38 + impulse * 82) * cos(t * 3.6 - f * 3);
      pen.beginPath();
      for (let j = 0; j <= 320; j++) {
        const u = j / 320;
        const x = 120 + u * 1000;
        const y = 370 + (f - 0.5) * 138 + a * sin(u * PI)
          + b * sin(2 * u * PI) + c * sin(5 * u * PI);
        pen.lineTo(x, y);
      }
      pen.strokeStyle = i % 11 ? '#8cbbe7' : '#e3f4ff';
      pen.globalAlpha = i % 11 ? 0.55 : 1;
      pen.lineWidth = i % 11 ? 0.9 : 2.3;
      pen.stroke();
    }
    pen.restore();
  }

  function still() {
    const age = time - pulse;
    if (scene === 'water') return sea.water(time, age);
    sea.background();
    if (scene === 'motion') movement(time, age);
    else sound(time, age);
    sea.finish();
  }

  // Two independent frames can be rasterised concurrently. Never queue work
  // behind a busy worker or present a late frame after a change of state.
  const workers = [];
  let threaded = Boolean(window.Worker && window.OffscreenCanvas);
  let version = 0, displayed = -1, release, currentWidth = 0;
  function renderFrame() {
    const target = new OffscreenCanvas(1, 1);
    const renderer = makeSea(target, new OffscreenCanvas(1, 1));
    self.onmessage = ({ data }) => {
      renderer.resize(data.width);
      renderer.water(data.time, data.age);
      const bitmap = target.transferToImageBitmap();
      self.postMessage({ bitmap, version: data.version, time: data.time }, [bitmap]);
    };
  }

  function stopWorkers() {
    for (const worker of workers) worker.terminate();
    workers.length = 0;
  }
  function fallback() {
    threaded = false;
    stopWorkers();
    still();
  }
  function startWorkers() {
    // A local blob keeps the source readable in one file and works from file://.
    const js = [makeSea.toString(), '\n(', renderFrame.toString(), ')()'];
    const url = URL.createObjectURL(new Blob(js, { type: 'text/javascript' }));
    try {
      const count = canvas.width >= 1450 && navigator.hardwareConcurrency >= 8 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const worker = new Worker(url);
        workers.push(worker);
        worker.onerror = event => {
          event.preventDefault();
          fallback();
        };
        worker.onmessage = ({ data }) => {
          worker.busy = false;
          if (data.version === version && data.time > displayed) {
            displayed = data.time;
            pen.save();
            pen.resetTransform();
            pen.drawImage(data.bitmap, 0, 0);
            pen.restore();
          }
          data.bitmap.close();
        };
      }
    } catch {
      fallback();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function tick(now) {
    if (now + 0.5 >= next) {
      next = Math.max(next + 1000 / 60, now);
      time += Math.min(0.08, Math.max(0, now - last) / 1000);
      last = now;
      if (scene === 'water' && threaded) {
        if (!workers.length) startWorkers();
        const worker = workers.find(w => !w.busy);
        if (worker) {
          worker.busy = true;
          worker.postMessage({ time, age: time - pulse, width: canvas.width, version });
        }
      } else still();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    version++;
    cancelAnimationFrame(frame);
    clearTimeout(release);
    play.setAttribute('aria-label', running ? 'Pause animation' : 'Play animation');
    play.title = play.getAttribute('aria-label');
    play.classList.toggle('playing', running);
    const active = visible && running && !document.hidden && !bonus?.open;
    if (!active || scene !== 'water') release = setTimeout(stopWorkers, 3000);
    if (active) {
      next = last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const w = Math.min(1620, Math.round(canvas.clientWidth * devicePixelRatio));
    if (!w || w === currentWidth) return;
    currentWidth = w;
    version++;
    sea.resize(w);
    still();
    canvas.classList.add('ready');
  }

  // A little plotter for curious readers. Each orbit is closed because both
  // frequencies are integers. Move one of them and the petals rearrange.
  const bonus = document.querySelector('.constellation');
  const routes = [[3, 8], [5, 12], [4, 13], [5, 16], [2, 7]];
  let trail = '', orbit = 0;
  function drawOrbit() {
    const sheet = bonus.querySelector('canvas');
    const c = sheet.getContext('2d');
    if (!c) return;
    const [a, b] = routes[orbit];
    bonus.querySelector('output').textContent = a + ' × ' + b;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, sheet.width, sheet.height);
    c.translate(sheet.width / 2, sheet.height / 2);
    const halo = c.createRadialGradient(0, 0, 125, 0, 0, 400);
    halo.addColorStop(0, '#1d2b3d');
    halo.addColorStop(.62, '#263e57');
    halo.addColorStop(1, '#141618');
    c.fillStyle = halo;
    c.fillRect(-600, -400, 1200, 800);
    for (let i = 0; i < 970; i++) {
      const x = sin(41 * i) * 592, y = cos(53 * i) * 393;
      c.fillStyle = i % 8 ? '#a9c7e556' : '#d9edff';
      c.fillRect(x, y, 2, 2);
    }
    for (let j = -24; j <= 24; j++) {
      const wave = j / 24;
      c.beginPath();
      for (let i = 0; i <= 960; i++) {
        const t = full * i / 960;
        const x = 273 * cos(a * t) + 96 * cos(b * t + wave);
        const y = 273 * sin(a * t) - 96 * sin(b * t + wave);
        c.lineTo(x, y * (.91 + .08 * wave));
      }
      c.lineWidth = j % 12 ? 1 : 2;
      c.strokeStyle = j % 12 ? '#98c9ff4a' : '#cbeaffb3';
      c.stroke();
    }
    // Connect the stars in the monogram.
    const stars = [[-100,73],[-100,-73],[-34,-73],[-6,-45],[-6,-13],
      [-38,8],[-100,8],[-3,73],[29,73],[29,-73],[29,8],[106,-73],[110,73]];
    c.lineWidth = 4;
    c.strokeStyle = '#bbdcff';
    for (const line of [[0,1,2,3,4,5,6],[5,7],[8,9],[11,10,12]]) {
      c.beginPath();
      for (const i of line) c.lineTo(...stars[i]);
      c.stroke();
    }
    for (const [x,y] of stars) {
      c.fillStyle = '#f4fbff';
      c.beginPath(); c.arc(x, y, 6, 0, full); c.fill();
      c.strokeStyle = '#c7e9ff6e'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 12, 0, full); c.stroke();
    }
  }
  bonus?.querySelector('.redraw').addEventListener('click', () => {
    orbit = (orbit + 1) % routes.length;
    drawOrbit();
  });
  bonus?.addEventListener('close', sync);
  function trace(key) {
    trail = (trail + key[0]).slice(-5);
    if (trail !== 'wmsmw' || !bonus?.showModal) return;
    trail = '';
    orbit = 0;
    bonus.showModal();
    sync();
    drawOrbit();
  }

  play.addEventListener('click', () => { running = !running; sync(); });
  drop.addEventListener('click', () => {
    version++;
    pulse = time;
    if (!running) {
      time += 0.65;
      still();
    }
  });
  if (choices) {
    choices.hidden = false;
    for (const button of choices.querySelectorAll('button')) {
      button.addEventListener('click', () => {
        trace(button.dataset.scene);
        if (scene === button.dataset.scene) return;
        scene = button.dataset.scene;
        for (const option of choices.querySelectorAll('button')) {
          option.setAttribute('aria-pressed', String(option === button));
        }
        panel.dataset.scene = scene;
        project.textContent = button.dataset.project;
        project.href = button.dataset.target;
        drop.title = button.dataset.action;
        drop.setAttribute('aria-label', drop.title);
        drop.querySelector('span').textContent = button.dataset.effect;
        pulse = -10;
        still();
        sync();
      });
    }
  }
  motion.addEventListener('change', () => { running = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  sync();
  panel.hidden = false;
})();
