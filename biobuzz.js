function ease(n) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}

// Atmospheric Entry is a paused, 288-frame Blender render. Page scroll is its only clock.
function initEntry(hero) {
  const stage = hero.querySelector('.entry-stage');
  const video = stage.querySelector('video');
  const showName = hyperionReveal(stage.querySelector('.entry-name'), video);
  const ambient = stage.querySelector('.entry-visual canvas').getContext('2d', { alpha: false });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const clamp = n => Math.max(0, Math.min(1, n));

  // The film's timing curve gives the clouds and the mechanical assembly more scroll distance.
  // These are [scroll fraction, Blender frame]. Interpolate with matching slopes at each join.
  const keys = [
    [0, 1], [.068, 30], [1/6, 61], [.235, 83], [1/3, 119], [.425, 139], [.50, 152],
    [.552, 165], [.608, 179], [2/3, 198], [5/6, 226], [.93, 256], [1, 288]
  ];
  const finalFrame = keys.at(-1)[1];
  const slope = i => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
  const speeds = keys.map((_, i) => {
    if (i === 0) return slope(0);
    if (i === keys.length - 1) return slope(i - 1);
    return 2 / (1 / slope(i - 1) + 1 / slope(i));
  });
  function frameAt(p) {
    let i = 0;
    while (p > keys[i + 1][0]) i++;
    const [x, a] = keys[i], [y, b] = keys[i + 1];
    const t = (p - x) / (y - x);
    const tangent = (1 - t) * speeds[i] - t * speeds[i + 1];
    return Math.round(a + (b - a) * ease(t) + (y - x) * t * (1 - t) * tangent);
  }

  let enabled = false;
  let distance = 0;
  let start = 0;
  let pending = 0;
  let lastProgress = -1;
  let wanted = 1;
  let issued = 0;
  let needsAmbient = false;
  const target = document.getElementById(location.hash.slice(1));
  const linkedBelow = target && !hero.contains(target) && !target.contains(hero);

  function loadEntry() {
    const compact = matchMedia('(max-width: 1024px)').matches || ['2g', 'slow-2g', '3g'].includes(connection?.effectiveType);
    video.preload = 'auto';
    video.src = compact ? 'assets/biobuzz-entry-720.mp4' : 'assets/biobuzz-entry-1080.mp4';
  }

  // Ignore the header and scroll padding above a linked section. Start loading
  // as the end of the stage comes back into view, before the pinned hold ends.
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    if (!enabled || !entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    loadEntry();
  }, { rootMargin: '-100px 0px 0px' }) : null;

  // Keep only the newest target when gestures arrive faster than the decoder.
  function seek() {
    if (!enabled || video.readyState < 1 || video.seeking || issued === wanted) return;
    issued = wanted;
    video.currentTime = (wanted - .5) / 24;
  }

  function present() {
    if (!enabled || video.readyState < 2 || video.seeking) return;
    // Extend the colors of the current frame into the margins of tall and ultrawide screens.
    if (ambient && needsAmbient) ambient.drawImage(video, 0, 0, 48, 27);
    if (video.hasAttribute('poster')) video.removeAttribute('poster');
    if (!stage.classList.contains('has-frame')) stage.classList.add('has-frame');
    // Wait for the final seek to finish, including when scrolling past several frames at once.
    showName(issued === finalFrame && wanted === finalFrame);
    seek();
  }

  function paint() {
    pending = 0;
    if (!enabled) return;
    const p = clamp((window.scrollY - start) / distance);
    if (lastProgress === p) return;
    lastProgress = p;
    stage.style.setProperty('--intro', 1 - ease((p - .006) / .09));
    const frame = frameAt(p);
    if (wanted === frame && issued) return;
    wanted = frame;
    // Pull back for the loose assemblies, then close in as the number plates seat.
    const width = 119 + 80 * (1 - ease((frame - 23) / 29))
      + 13 * ease((frame - 124) / 36) + 34 * ease((frame - 218) / 62);
    // Let the assembled robot settle lower in the frame to make room for the name.
    const landing = ease((frame - 252) / (finalFrame - 252));
    const pan = -3.8 * (ease((frame - 32) / 16) - ease((frame - 50) / 18))
      + 5 * ease((frame - 72) / 32) - 1.8 * ease((frame - 164) / 24) - 3.2 * ease((frame - 220) / 32);
    const lift = 5.5 * (ease((frame - 70) / 34) - ease((frame - 126) / 32))
      + 2 * ease((frame - 229) / 48) * (1 - landing);
    stage.style.setProperty('--landing', landing);
    stage.style.setProperty('--framing', width + '%');
    stage.style.setProperty('--pan', pan + '%');
    stage.style.setProperty('--lift', lift + '%');
    if (video.hasAttribute('poster')) showName(frame === finalFrame);
    seek();
  }

  function queue() {
    if (!pending) pending = requestAnimationFrame(paint);
  }

  function measure() {
    if (!enabled) return;
    const style = getComputedStyle(stage);
    start = window.scrollY + hero.getBoundingClientRect().top - parseFloat(style.top);
    // Keep the original scrubbing speed and hold the named robot briefly before unpinning.
    const hold = stage.offsetHeight * Number(style.getPropertyValue('--end-hold'));
    distance = Math.max(1, hero.offsetHeight - stage.offsetHeight - hold);
    const ratio = stage.clientWidth / stage.clientHeight;
    needsAmbient = ratio < 1.6 || ratio > 1.98;
    if (video.hasAttribute('poster')) showName(wanted === finalFrame);
    present();
    queue();
  }

  function configure() {
    const play = !reduced.matches && !connection?.saveData && !video.error
      && Boolean(video.canPlayType('video/mp4'));
    if (enabled === play) return;
    const previousBottom = hero.getBoundingClientRect().bottom;
    const below = previousBottom <= innerHeight + 1 && window.scrollY > 0;
    enabled = play;
    hero.classList.toggle('is-interactive', enabled);
    // Keep the reader at the same content when motion settings change below the film.
    if (below) window.scrollBy(0, hero.getBoundingClientRect().bottom - previousBottom);
    else if (!enabled) window.scrollTo(0, start);
    if (!enabled) {
      lastProgress = -1;
      observer?.disconnect();
      window.removeEventListener('scroll', queue);
      stage.classList.remove('has-frame');
      video.removeAttribute('poster');
      showName(false);
      stage.style.removeProperty('--intro');
      if (!video.error) {
        video.removeAttribute('src');
        video.load();
      }
      issued = 0;
      return;
    }
    if (observer && (below || linkedBelow)) {
      // The full-size final still covers the hold while the first seek completes.
      video.poster = 'assets/biobuzz-field.webp';
      stage.classList.add('has-frame');
      // An earlier observation can see the top before the browser follows the fragment.
      if (document.readyState === 'complete') observer.observe(hero);
    } else loadEntry();
    window.addEventListener('scroll', queue, { passive: true });
    measure();
  }

  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('canplay', present);
  video.addEventListener('seeked', present);
  video.addEventListener('play', () => video.pause());
  video.addEventListener('error', configure);
  reduced.addEventListener('change', configure);
  connection?.addEventListener?.('change', configure);
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', () => {
    measure();
    if (enabled && !video.hasAttribute('src')) observer?.observe(hero);
  });
  configure();
}

const hero = document.querySelector('.biobuzz-hero');
if (hero) initEntry(hero);

// Move the split from the pit to the field as the photos cross the viewport.
function initDebut(story) {
  const photos = story.querySelector('.debut-split');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stacked = matchMedia('(max-width: 640px)');
  let pointer = null;
  let frame = 0;
  const clamp = n => Math.max(-1, Math.min(1, n));

  function paint() {
    frame = 0;
    const rect = photos.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    let focus = (center - innerHeight / 2) / (innerHeight * .4);
    if (pointer) {
      const position = stacked.matches ? (pointer.y - rect.top) / rect.height
        : (pointer.x - rect.left) / rect.width;
      focus = (.5 - position) / .35;
    }
    photos.style.setProperty('--focus', clamp(focus).toFixed(3));
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function move(event) {
    pointer = event.type === 'pointermove' && event.pointerType === 'mouse'
      ? { x: event.clientX, y: event.clientY } : null;
    queue();
  }

  let inView = false;
  function configure() {
    const active = inView && !reduced.matches;
    if (active) story.classList.add('is-in-view');
    const listen = active ? 'addEventListener' : 'removeEventListener';
    window[listen]('scroll', move);
    window[listen]('resize', move);
    photos[listen]('pointermove', move);
    photos[listen]('pointerleave', move);
    if (active) queue();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer = null;
      photos.style.removeProperty('--focus');
    }
  }

  reduced.addEventListener('change', configure);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    configure();
  }, { rootMargin: '0px 0px -64px' }).observe(story);
}

const debut = document.querySelector('#biobuzz-story');
if (debut && 'IntersectionObserver' in window) initDebut(debut);

// Inside BioBuzz. Both scroll and the headings use the same three camera stops.
function initMechanisms(scene) {
  const stage = scene.querySelector('#biobuzz-design');
  const video = stage.querySelector('.mechanism-view');
  const items = [...stage.querySelectorAll('.biobuzz-mechanism')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const stops = [24, 56, 104]; // Zero-based frames in the 30 fps studio orbit.
  let enabled = false;
  let mast, travel, approach;
  let active = -1;
  let wanted = 0;
  let issued = 0;
  let pending = 0;

  const buttons = items.map((item, index) => {
    const heading = item.querySelector('h3');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = heading.textContent;
    button.addEventListener('click', () => {
      const position = index / (items.length - 1);
      window.scrollTo({ top: scene.offsetTop - mast + position * travel, behavior: 'smooth' });
    });
    return button;
  });

  function seek() {
    if (!enabled || !video.readyState || video.seeking || issued === wanted) return;
    issued = wanted;
    video.currentTime = (wanted + .5) / 30;
  }

  function update() {
    pending = 0;
    if (!enabled) return;
    const offset = mast - scene.getBoundingClientRect().top;
    const step = Math.min(1, Math.max(0, offset / travel)) * (stops.length - 1);
    const index = Math.round(step);
    if (index !== active) {
      active = index;
      stage.style.setProperty('--mechanism', index);
      items.forEach((item, i) => {
        item.classList.toggle('is-current', i === index);
        buttons[i].setAttribute('aria-pressed', String(i === index));
      });
    }
    // Push in as the section enters, then pause briefly at each detail.
    const from = Math.min(Math.floor(step), stops.length - 2);
    wanted = Math.round(offset < 0
      ? stops[0] * ease(1 + offset / approach)
      : stops[from] + (stops[from + 1] - stops[from]) * ease((step - from - .12) / .76));
    seek();
  }

  function queue() {
    if (!pending) pending = requestAnimationFrame(update);
  }

  // Wait until the reader gets near the tour before loading another movie.
  const observer = new IntersectionObserver(([entry]) => {
    if (!enabled) return;
    if (entry.isIntersecting) {
      if (!video.src) {
        video.preload = 'auto';
        video.src = 'assets/biobuzz-mechanisms.mp4';
      }
      window.addEventListener('scroll', queue, { passive: true });
    } else {
      window.removeEventListener('scroll', queue);
    }
    update();
  }, { rootMargin: '100% 0px' });

  function configure() {
    const before = scene.getBoundingClientRect();
    const eligible = !motion.matches && !connection?.saveData && !video.error
      && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
    scene.classList.toggle('is-touring', eligible);
    const fits = eligible && stage.scrollHeight <= stage.clientHeight + 1;
    scene.classList.toggle('is-touring', fits);
    if (enabled !== fits) {
      enabled = fits;
      active = -1;
      items.forEach((item, i) => {
        item.classList.remove('is-current');
        item.querySelector('h3').replaceChildren(enabled ? buttons[i] : buttons[i].textContent);
      });
      if (enabled) {
        observer.observe(scene);
      } else {
        observer.disconnect();
        window.removeEventListener('scroll', queue);
      }
      // Keep the timeline and results in place if the layout changes above them.
      if (before.bottom <= 0) window.scrollBy(0, scene.getBoundingClientRect().bottom - before.bottom);
    }
    if (!enabled) return;
    mast = parseFloat(getComputedStyle(stage).top);
    travel = scene.offsetHeight - stage.offsetHeight;
    approach = stage.clientHeight * .62;
    update();
  }

  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('seeked', seek);
  video.addEventListener('error', configure);
  motion.addEventListener('change', configure);
  connection?.addEventListener?.('change', configure);
  window.addEventListener('resize', configure);
  window.addEventListener('pageshow', configure);
  configure();
}

const mechanisms = document.querySelector('.mechanism-scene');
if (mechanisms && 'IntersectionObserver' in window && mechanisms.querySelector('video').canPlayType('video/mp4')) {
  initMechanisms(mechanisms);
}

// Pins the BioBuzz timeline while the reader scrolls through its events in place,
// like DeCode. Without JavaScript, with reduced motion, or when the pinned stage
// does not fit the viewport, the timeline stays in its linear layout.
const content = document.querySelector('.biobuzz-content');
const scene = content?.querySelector('.biobuzz-timeline-scene');
const stage = scene?.querySelector('.biobuzz-timeline');

if (content && scene && stage) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const list = stage.querySelector('.decode-timeline');
  const items = [...list.querySelectorAll('.decode-timeline-item')];
  const panels = [...stage.querySelectorAll('.decode-event-panel')];
  // Scroll distance in stage heights: a hold on the first event, one step per
  // later event, then a hold on the last event before the stage releases.
  const HOLD = .35;
  const STEP = .8;
  let pinned = false;
  let markers = [];
  let span = 1;
  let current = -1;
  let previousProgress = -1;
  let frame = 0;
  let headerHeight, stageHeight;

  function setPanels(active) {
    panels.forEach((panel, index) => {
      const hidden = pinned && index !== active;
      if (hidden && panel.contains(document.activeElement)) stage.focus({ preventScroll: true });
      panel.classList.toggle('is-current', pinned && index === active);
      if (pinned) panel.setAttribute('aria-hidden', String(hidden));
      else panel.removeAttribute('aria-hidden');
      panel.inert = hidden;
    });
    items.forEach((item, index) => {
      item.classList.toggle('is-current', pinned && index === active);
      if (pinned && index === active) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }

  function update() {
    frame = 0;
    if (!pinned) return;
    const scrolled = (headerHeight - scene.getBoundingClientRect().top) / stageHeight;
    const steps = Math.max(1, items.length - 1) * STEP;
    const progress = Math.min(1, Math.max(0, (scrolled - HOLD) / steps));
    if (progress === previousProgress) return;
    previousProgress = progress;
    let active = 0;
    items.forEach((item, index) => {
      const reached = progress + .0001 >= (markers[index] - markers[0]) / span;
      item.classList.toggle('is-reached', reached);
      if (reached) active = index;
    });
    list.style.setProperty('--timeline-progress', progress);
    if (active !== current) {
      current = active;
      setPanels(active);
    }
  }

  function queue() {
    if (pinned && !frame) frame = requestAnimationFrame(update);
  }

  function configure() {
    content.classList.add('has-biobuzz-timeline');
    pinned = !motion.matches && list.offsetHeight > 0;
    // The pinned stage stacks panels in one cell; fall back if it overflows.
    if (pinned) pinned = stage.scrollHeight <= stage.clientHeight + 1;
    content.classList.toggle('has-biobuzz-timeline', pinned);
    current = -1;
    previousProgress = -1;
    if (pinned) {
      headerHeight = document.querySelector('.site-header').getBoundingClientRect().height;
      stageHeight = stage.offsetHeight;
      markers = items.map(item => item.offsetTop);
      span = Math.max(1, markers.at(-1) - markers[0]);
      list.style.setProperty('--timeline-length', `${span}px`);
      const steps = Math.max(1, items.length - 1) * STEP;
      scene.style.height = `${stageHeight * (1 + HOLD * 2 + steps)}px`;
      update();
    } else {
      scene.style.removeProperty('height');
      list.style.removeProperty('--timeline-progress');
      list.style.removeProperty('--timeline-length');
      items.forEach(item => item.classList.remove('is-reached'));
      setPanels(-1);
    }
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', configure);
  motion.addEventListener('change', configure);
  configure();
}

// Draw the name behind the robot on the final frame.
function hyperionReveal(canvas, video) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const name = canvas.textContent.toUpperCase();
  // The wheel and side plates in the 1920 × 1080 frame, before the responsive crop.
  const silhouette = new Path2D(
    'M-4000 -4000H6000V420H1254V296Q1254 286 1245 286H1234Q1210 280 1202 239' +
    'Q1201 226 1193 226H1154Q1142 202 1123 202H1077Q1058 202 1045 227H1019' +
    'Q1008 227 1006 241L992 296L980 315H925L896 294H886L830 323V420H-4000Z');

  let width, height;
  return visible => {
    if (canvas.hidden === visible) canvas.hidden = !visible;
    if (!visible) return;
    const bounds = canvas.getBoundingClientRect();
    if (width === bounds.width && height === bounds.height) return;
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(devicePixelRatio, 2, 2560 / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const film = video.getBoundingClientRect();
    const top = film.top - bounds.top;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(film.left - bounds.left, top);
    ctx.scale(film.width / 1920, film.height / 1080);
    ctx.clip(silhouette);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const wheel = top + film.height * 202 / 1080;
    const maxHeight = Math.min(height * .20, (wheel - height * .045) / .82);
    ctx.font = 'bold 160px ' + getComputedStyle(canvas).fontFamily;
    ctx.textAlign = 'center';
    const metrics = ctx.measureText(name);
    const fit = Math.min(width * .88 / metrics.width, maxHeight / metrics.actualBoundingBoxAscent);
    ctx.translate(width / 2, wheel + metrics.actualBoundingBoxAscent * fit * .18);
    ctx.scale(fit, fit);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, 0, 0);
  };
}
