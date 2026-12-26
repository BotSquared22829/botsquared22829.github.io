// A seamless source of fine wisps and broad eddies. Interpolate across tile edges
// so fresh smoke can flow in from below for as long as the card is visible.
function smokeNoise() {
  const tile = new Float32Array(256 * 256);
  const grid = new Float32Array(tile.length);
  const mix = (a, b, t) => a + t * (b - a);
  const smooth = t => t * t * (3 - 2 * t);
  let seed = 22829;
  for (let size = 64; size >= 2; size /= 2) {
    for (let y = 0; y < 256; y += size) {
      for (let x = 0; x < 256; x += size) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        grid[y * 256 + x] = (seed / 4294967296 - .5) * Math.sqrt(size / 64);
      }
    }
    for (let y = 0; y < 256; y++) {
      const top = (y - y % size) * 256;
      const bottom = (top + size * 256) % tile.length;
      const fy = smooth(y % size / size);
      for (let x = 0; x < 256; x++) {
        const left = x - x % size;
        const right = (left + size) % 256;
        const fx = smooth(x % size / size);
        tile[y * 256 + x] += mix(mix(grid[top + left], grid[top + right], fx),
          mix(grid[bottom + left], grid[bottom + right], fx), fy);
      }
    }
  }

  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const left = ix & 255, right = (ix + 1) & 255;
    const top = (iy & 255) * 256, bottom = ((iy + 1) & 255) * 256;
    return mix(mix(tile[top + left], tile[top + right], x - ix),
      mix(tile[bottom + left], tile[bottom + right], x - ix), y - iy);
  };
}

function initSmoke(canvas, mask, reduced) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const studio = canvas.parentElement;
  const { width, height } = canvas;
  const pixels = context.createImageData(width, height);
  // putImageData replaces the whole frame. Then clip it to the space around
  // the robot, without reading pixels from a local image or a CSS mask.
  context.globalCompositeOperation = 'destination-in';
  const field = () => new Float32Array(width * height);
  const windX = field(), windY = field();
  let density = field(), next = field();
  const light = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    const h = y / height;
    light[y] = 104 * Math.exp(-((h - .36) ** 2) / .077) + 34 * Math.exp(-((h - .7) ** 2) / .036);
  }
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = 226;
    pixels.data[i + 1] = 230;
    pixels.data[i + 2] = 238;
  }

  // A moving pointer creates two opposing curls, one on either side of its path.
  // Follow the whole stroke even if the browser coalesces several pointer events.
  function stir(cx, cy, dx, dy) {
    const radius = 39;
    const strength = Math.min(1, Math.hypot(dx, dy) / 9);
    for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(height, cy + radius); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(width, cx + radius); x++) {
        const u = (x - cx) / radius, v = (y - cy) / radius;
        const f = 1 - u * u - v * v;
        if (f <= 0) continue;
        const i = y * width + x;
        const spin = 6 * (dx * v - dy * u);
        windX[i] += (dx * f - v * spin) * f * f * .32;
        windY[i] += (dy * f + u * spin) * f * f * .32;
        const rim = (1 - f) * (1 + noise(x, y + time));
        density[i] = Math.min(1.35, density[i] + strength * f ** 3 * (rim - density[i] * .48 * f ** 3));
      }
    }
  }

  let pointer = null, previous = null;
  let breezeX = 0, breezeY = 0, driftX = 0, driftY = 0;
  let visible = false, frame = 0, last = 0, time = 0, activeUntil = 0, noise;
  function point(event) {
    if (!frame) return;
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * width / rect.width,
      y: (event.clientY - rect.top) * height / rect.height
    };
    if (event.type === 'pointerdown') {
      stir(pointer.x, pointer.y, 0, -9);
      breezeY = -.8;
      previous = pointer;
    }
  }
  function leave() { pointer = previous = null; }
  studio.addEventListener('pointermove', point);
  studio.addEventListener('pointerdown', point);
  studio.addEventListener('pointerleave', leave);
  studio.addEventListener('pointercancel', leave);

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (pointer !== previous) activeUntil = now + 450;
    if (now - last < (now < activeUntil ? 15 : 32)) return;
    const dt = last ? Math.min(2, (now - last) * .03) : 1;
    last = now;
    const refill = time === 0 ? 1 : 1 - Math.exp(-.062 * dt);
    time += dt * .13;
    if (pointer && pointer !== previous) {
      const dx = previous ? pointer.x - previous.x : 0;
      const dy = previous ? pointer.y - previous.y : -5;
      breezeX = Math.max(-1, Math.min(1, breezeX + dx * .018));
      breezeY = Math.max(-1, Math.min(1, breezeY + dy * .018));
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 9));
      for (let s = 0; s < steps; s++) {
        stir(pointer.x - dx * s / steps, pointer.y - dy * s / steps, dx / steps, dy / steps);
      }
      previous = pointer;
    }
    // A sweep across the solid part of the robot still moves the banks beside it.
    const decay = Math.exp(-.095 * dt);
    breezeX *= decay;
    breezeY *= decay;
    driftX += dt * breezeX;
    driftY += dt * breezeY;

    // Trace each sample backwards through the wake. Replenish the rising
    // smoke gradually so the motion keeps its fine texture as the wind dies.
    const drag = Math.exp(-.115 * dt);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const a = noise(x - time - driftX, y + time - driftY);
        const b = noise(x + time * .6 + 83, y * 1.4 + time + 71);
        const wisp = noise(x * 1.2 + b * 28 - time - driftX, y * 1.7 + a * 23 + time * 1.6 - driftY);
        const source = Math.max(0, .41 + wisp * .64 + a * .25);
        const px = Math.max(0, Math.min(width - 1.001, x - (windX[i] + breezeX + .1 + b * .45) * dt));
        const py = Math.max(0, Math.min(height - 1.001, y - (windY[i] + breezeY - .19 + a * .32) * dt));
        const ix = Math.floor(px), iy = Math.floor(py);
        const j = iy * width + ix;
        const fx = px - ix, fy = py - iy;
        const advected = (density[j] * (1 - fx) + density[j + 1] * fx) * (1 - fy)
          + (density[j + width] * (1 - fx) + density[j + width + 1] * fx) * fy;
        next[i] = advected + (source - advected) * refill;
        pixels.data[i * 4 + 3] = next[i] * light[y] * (1 + wisp * .74);
        windX[i] *= drag;
        windY[i] *= drag;
      }
    }
    [density, next] = [next, density];
    context.putImageData(pixels, 0, 0);
    context.drawImage(mask, 0, 0, width, height);
  }

  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    leave();
    if (visible && !document.hidden && !reduced.matches) {
      noise ??= smokeNoise();
      last = 0;
      frame = requestAnimationFrame(draw);
    }
  }
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(studio);
}

// Static visits need neither the mask download nor the simulation buffers.
const smokeMotion = matchMedia('(prefers-reduced-motion: reduce)');
function loadSmoke() {
  if (smokeMotion.matches) return;
  smokeMotion.removeEventListener('change', loadSmoke);
  const mask = new Image();
  mask.onload = () => initSmoke(document.querySelector('.robot-smoke'), mask, smokeMotion);
  mask.src = 'assets/biobuzz-smoke-mask.webp';
}
if (smokeMotion.matches) smokeMotion.addEventListener('change', loadSmoke);
else loadSmoke();
