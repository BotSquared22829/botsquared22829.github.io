// Hive intro: the head script adds .biobuzz-intro-on; any input skips it, and the
// overlay is removed once it has faded so it never blocks the page.
const root = document.documentElement;
const hiveIntro = document.querySelector('.biobuzz-intro');

if (hiveIntro && !root.classList.contains('biobuzz-intro-on')) hiveIntro.remove();
else if (hiveIntro) {
  const inputs = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  const release = () => inputs.forEach(type => window.removeEventListener(type, skip));
  function skip() {
    root.classList.add('biobuzz-intro-skip');
    release();
  }
  inputs.forEach(type => window.addEventListener(type, skip, { passive: true }));

  // Once the wordmark has landed, aim its exit at the page title so it glides into place.
  const mark = hiveIntro.querySelector('.biobuzz-intro-mark');
  const title = document.querySelector('.biobuzz-title > span');
  hiveIntro.addEventListener('animationend', event => {
    if (event.target === mark && event.animationName === 'biobuzz-mark-in' && title) {
      const box = mark.getBoundingClientRect();
      const from = mark.firstElementChild.getBoundingClientRect();
      const to = title.getBoundingClientRect();
      if (to.bottom < 0 || to.top > window.innerHeight) return;
      // Scale about the mark's own center so the text's center lands on the title's center.
      const scale = to.width / from.width;
      const origin = [box.left + box.width / 2, box.top + box.height / 2];
      const center = [from.left + from.width / 2, from.top + from.height / 2];
      const target = [to.left + to.width / 2, to.top + to.height / 2];
      mark.style.setProperty('--to-x', `${target[0] - origin[0] - scale * (center[0] - origin[0])}px`);
      mark.style.setProperty('--to-y', `${target[1] - origin[1] - scale * (center[1] - origin[1])}px`);
      mark.style.setProperty('--to-s', scale);
      mark.style.setProperty('--to-o', 1);
    }
    if (event.target !== hiveIntro) return;
    release();
    hiveIntro.remove();
  });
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
  let frame = 0;

  const header = () => document.querySelector('.site-header').getBoundingClientRect().height;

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
    const stageHeight = stage.offsetHeight;
    const scrolled = (window.scrollY + header() - (scene.getBoundingClientRect().top + window.scrollY)) / stageHeight;
    const steps = Math.max(1, items.length - 1) * STEP;
    const progress = Math.min(1, Math.max(0, (scrolled - HOLD) / steps));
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
    if (!frame) frame = requestAnimationFrame(update);
  }

  function configure() {
    content.classList.add('has-biobuzz-timeline');
    pinned = !motion.matches;
    // The pinned stage stacks panels in one cell; fall back if it overflows.
    if (pinned) pinned = stage.scrollHeight <= stage.clientHeight + 1;
    content.classList.toggle('has-biobuzz-timeline', pinned);
    current = -1;
    if (pinned) {
      markers = items.map(item => item.offsetTop);
      span = Math.max(1, markers.at(-1) - markers[0]);
      list.style.setProperty('--timeline-length', `${span}px`);
      const steps = Math.max(1, items.length - 1) * STEP;
      scene.style.height = `${stage.offsetHeight * (1 + HOLD * 2 + steps)}px`;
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
