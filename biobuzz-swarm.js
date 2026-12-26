// The same flecks of gold trace the BioBuzz emblem, then the page's actual heading.
// The draft player can also draw this scene at any point in its 2.85s timeline.
function createBioBuzzSwarm() {
  const stage = document.querySelector('.entry-stage');
  const intro = stage.querySelector('.entry-intro');
  const title = document.getElementById('biobuzz-title');
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  const w = stage.clientWidth, h = innerHeight;
  if (!c || !w || !h) return null;

  canvas.className = 'entry-effect';
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio, 2, 1920 / Math.max(w, h));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  c.scale(canvas.width / w, canvas.height / h);

  const tau = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(t, start, end) {
    const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }

  // A fixed seed keeps the paths consistent across visits and replays.
  let seed = 22829;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function layer(width, height, scale, paint) {
    const buffer = document.createElement('canvas');
    buffer.width = Math.ceil(width * scale);
    buffer.height = Math.ceil(height * scale);
    const ctx = buffer.getContext('2d');
    ctx.scale(buffer.width / width, buffer.height / height);
    paint(ctx);
    return buffer;
  }

  function hex(ctx, x, y, r) {
    const dy = r * Math.sqrt(3) / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + r / 2, y + dy);
    ctx.lineTo(x - r / 2, y + dy);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - r / 2, y - dy);
    ctx.lineTo(x + r / 2, y - dy);
    ctx.closePath();
    ctx.fill();
  }

  // Sample both silhouettes on staggered rows. The stamp's gray values set
  // the brightness of the particles that pass through each of its seven cells.
  function samples(mask, scale, step) {
    const { width, height } = mask;
    const pixels = mask.getContext('2d').getImageData(0, 0, width, height).data;
    const points = [];
    for (let row = 0; row * step < height; row++) {
      const y = Math.floor(row * step);
      for (let col = .5 * (row % 2); col * step < width; col++) {
        const x = Math.floor(col * step);
        const i = 4 * (width * y + x);
        if (pixels[i + 3] > 120) {
          points.push({ x: (x - width / 2) * scale, y: (y - height / 2) * scale, light: pixels[i] });
        }
      }
    }
    return points;
  }

  function stamp(ctx) {
    ctx.translate(150, 150);
    const shades = ['#ccc', '#555', '#555', '#fff', '#ccc', '#fff', '#ccc'];
    shades.forEach((shade, i) => {
      const angle = i * tau / 6 - Math.PI / 2;
      const d = i === 6 ? 0 : 92;
      ctx.fillStyle = shade;
      hex(ctx, d * Math.cos(angle), d * Math.sin(angle), 48);
    });
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 6;
    ctx.stroke(new Path2D('M-85 -67h19l8 13 M75 -67h19l8 13 M99 49l-11 18H73 M-19 9l8 14H8'));
  }

  // Measure the text run inside the heading so the particles line up with the
  // glyphs even when the system font or mobile layout changes.
  const rect = title.getBoundingClientRect();
  const targetX = rect.left + rect.width / 2, targetY = rect.top + rect.height / 2;
  const style = getComputedStyle(title);
  const range = document.createRange();
  range.selectNodeContents(title);
  const run = range.getBoundingClientRect();
  const type = layer(rect.width, rect.height, 360 / rect.width, ctx => {
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    ctx.letterSpacing = style.letterSpacing;
    const metrics = ctx.measureText(title.textContent);
    const ascent = metrics.fontBoundingBoxAscent ?? run.height * .8;
    ctx.translate(run.left - rect.left, run.top - rect.top + ascent);
    ctx.scale(run.width / metrics.width, 1);
    ctx.fillText(title.textContent, 0, 0);
  });

  const width = Math.min(w * .81, h * 1.02, 960);
  const size = Math.min(w * .52, h * .42);
  const cx = w / 2, cy = h / 2;
  const zoom = width / rect.width;
  const spacing = width / 180;
  const letters = samples(type, width / 360, 2);
  const hive = samples(layer(300, 300, 1, stamp), size / 300, 3.1);
  // Preserve left-to-right flow while allowing neighboring streams to interlace.
  for (const set of [letters, hive]) {
    set.forEach(p => p.order = p.x + (rand() - .5) * size * .22);
    set.sort((a, b) => a.order - b.order);
  }

  const tones = ['#91471d', '#c9761f', '#ffa72a', '#ffce58', '#ffe77c', '#fff0b7', '#fffce0'];
  const chips = tones.map(color => layer(18, 18, 1, ctx => {
    ctx.fillStyle = color;
    hex(ctx, 9, 9, 9);
  }));
  const wave = letters.map((end, i) => {
    const rank = i / letters.length;
    const src = hive[Math.floor(rank * hive.length)];
    const phi = rand() * tau;
    const side = rank + .12 * Math.cos(phi) < .5 ? -1 : 1;
    const stream = Math.floor(rand() * 3);
    return {
      src, end, rank, phi, depth: rand(),
      startX: side * .7 * rand() * w,
      startY: (rand() - .5) * size * .22,
      arc: stream * 2.094,
      shift: rand() * 240 + rank * 192,
      arrival: rand() * 290,
      diameter: .65 + rand() * .72,
      tone: Math.min(6, Math.floor(src.light / 73 + rand() * 3.6)),
      escape: rand() < .18
    };
  });

  const backdrop = layer(w, h, 1, ctx => {
    const sky = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * .55);
    sky.addColorStop(0, '#211711');
    sky.addColorStop(.52, '#0b0909');
    sky.addColorStop(1, '#020304');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffdb8d44';
    for (let i = 0; i < 500; i++) {
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, rand() * .8, 0, tau);
      ctx.fill();
    }
  });
  const loose = Array.from({ length: 76 }, () => ({
    x: rand() * w, y: rand() * h, depth: rand(), phase: rand() * tau
  }));

  function draw(t) {
    if (!canvas.isConnected) {
      stage.classList.add('is-arriving');
      intro.before(canvas);
    }
    const travel = ease(t, 2010, 2740);
    const lit = ease(t, 1790, 2190);
    const scatter = ease(t, 1940, 2570);
    const scale = mix(zoom, 1, travel);
    const x = mix(cx, targetX, travel), y = mix(cy, targetY, travel);
    const warm = 1 - ease(t, 2100, 2690);
    title.style.opacity = lit;
    title.style.transform = `translate(${x - targetX}px, ${y - targetY}px) scale(${scale})`;
    title.style.filter = `sepia(${warm}) saturate(${1 + 3 * warm})`;
    stage.style.setProperty('--details', ease(t, 2420, 2790));

    c.clearRect(0, 0, w, h);
    c.globalAlpha = 1 - ease(t, 1930, 2680);
    c.drawImage(backdrop, 0, 0, w, h);
    for (const p of loose) {
      const px = (p.x + (t * .026 + 110 * scatter) * p.depth) % w;
      const py = p.y + Math.sin(p.phase + t * .002) * 28;
      const r = 1 + p.depth ** 5 * 6;
      c.globalAlpha = (1 - travel) * (.29 + .21 * Math.sin(t * .004 + p.phase));
      c.drawImage(chips[4], px, py, r, r);
    }

    // Three curling streams settle into the stamp, then sweep across the word.
    for (const p of wave) {
      const a = 1 - ease(t, p.arrival - 210, p.arrival + 545);
      const b = ease(t, 770 + p.shift, 1435 + p.shift);
      const arc = Math.sin(Math.PI * b);
      const radius = a * size * .64;
      const jitter = Math.sin(t * .006 + p.phi);
      const fly = p.escape ? ease(t, 1790 + p.shift, 2360 + p.shift) : 0;
      const dx = p.src.x * (1 - b) * (1 - a) + p.end.x * b;
      const dy = (p.src.y * (1 - b) + p.end.y * b) * (1 - .93 * a) * (1 - .84 * arc);
      const waveX = arc * size * (.09 * Math.sin(p.phi) + .27 * Math.cos(p.arc + 3 * b));
      const waveY = arc * size * (.045 * Math.cos(p.phi) + .38 * Math.sin(p.arc + 2 * b + 6 * p.rank));
      const drift = (.12 + .26 * (1 - b)) * spacing;
      const px = x + dx * scale / zoom + a * p.startX + waveX + jitter * drift + fly * w * (.1 + p.depth * .6);
      const theta = p.arc + t * .005 + px / w * 8;
      const py = y + dy * scale / zoom + a * p.startY + radius * Math.sin(theta) + waveY
        + drift * Math.cos(t * .005 + p.phi) + fly * h * (.06 + p.depth * .33);
      const r = mix(size / 80, spacing, b) * p.diameter * (1 + a * p.depth * .65 + arc * .16);
      c.globalAlpha = (p.escape ? 1 - fly : 1 - lit) * (.79 + .21 * jitter);
      const tone = Math.min(6, p.tone + (jitter > .89 ? 1 : 0));
      c.drawImage(chips[tone], px - r / 2, py - r / 2, r, r * (.8 + .2 * Math.cos(p.phi + t * .01)));
    }
  }

  function finish() {
    canvas.remove();
    stage.classList.remove('is-arriving');
    stage.style.removeProperty('--details');
    for (const key of ['transform', 'opacity', 'filter']) title.style.removeProperty(key);
  }

  return { duration: 2850, draw, finish };
}

// The film still follows native scroll. A gesture ends the intro without
// cancelling the event, so the very first scroll also advances the film.
function playBioBuzzSwarm() {
  const root = document.documentElement;
  if (!root.classList.contains('swarm-pending')) return;
  root.classList.remove('swarm-pending');
  const hero = document.querySelector('.biobuzz-hero.is-interactive');
  if (!hero || location.hash || scrollY || document.activeElement !== document.body) return;

  const swarm = createBioBuzzSwarm();
  if (!swarm) return;
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true };
  let frame;
  let start;

  function finish() {
    cancelAnimationFrame(frame);
    listeners.abort();
    swarm.finish();
  }

  function tick(now) {
    start ??= now;
    if (now - start >= swarm.duration || !hero.classList.contains('is-interactive')) return finish();
    swarm.draw(now - start);
    frame = requestAnimationFrame(tick);
  }

  for (const type of ['click', 'keydown', 'focusin', 'wheel', 'touchmove', 'resize', 'pagehide', 'hashchange']) {
    window.addEventListener(type, finish, options);
  }
  window.addEventListener('scroll', () => { if (scrollY) finish(); }, options);
  swarm.draw(0);
  frame = requestAnimationFrame(tick);
}

playBioBuzzSwarm();
