const root = document.documentElement;
const opensAtHero = () => !location.hash || location.hash === '#' || location.hash === '#main';
history.scrollRestoration = opensAtHero() ? 'manual' : 'auto';
if (opensAtHero()) {
  // Reloading the home page starts the story instead of restoring a later video frame.
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}
root.classList.add('js');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let motionReduced = motionPreference.matches;
const shortScreen = window.matchMedia('(max-height: 650px), (max-width: 380px) and (max-height: 740px)');
const navigation = document.querySelector('#navigation');
const readingProgress = document.querySelector('.reading-progress');

function hashTarget() {
  if (location.hash.length < 2) return null;
  let id = location.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // A pasted URL can contain a literal percent sign; keep the page usable.
  }
  return document.getElementById(id);
}
const hero = document.querySelector('.hero');
const heroStage = document.querySelector('.hero-stage');
const heroContent = document.querySelector('.hero-content');
const heroVideo = document.querySelector('#hero-video');
const heroTeamName = document.querySelector('.hero-team-name');
const heroLearnMore = document.querySelector('.hero-learn-more');
const heroCutout = document.querySelector('.hero-robot-cutout');
const heroScene = heroCutout.parentElement;
let cutoutContext = heroCutout.getContext('2d', { willReadFrequently: true });
let cutoutTime = -1;
let displayedHeroTime = 0;
let heroUnavailable = false;
let robotLeftEdge = null;

// Read a whole RGBA pixel at once, in the platform's native byte order.
const opaqueBlack = new Uint32Array(Uint8Array.of(0, 0, 0, 255).buffer)[0];
const brightBits = new Uint32Array(Uint8Array.of(248, 248, 248, 0).buffer)[0];
function maskHeroPixels(pixels, width, height) {
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, width * height);
  let leftEdge = width;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const pixel = words[i];
      if (pixel === opaqueBlack) {
        words[i] = 0;
        continue;
      }
      // Right of the known edge, any channel >= 8 already has the correct alpha.
      if (x >= leftEdge && (pixel & brightBits)) continue;
      const j = i * 4;
      const brightness = Math.max(pixels[j], pixels[j + 1], pixels[j + 2]);
      if (brightness < 8) pixels[j + 3] = brightness * 32;
      if (brightness > 12 && x < leftEdge) leftEdge = x;
    }
  }
  return leftEdge < width ? leftEdge / width : null;
}

function drawHeroCutout() {
  if (!heroAnimated || heroVideo.readyState < 2 || heroVideo.seeking) return;
  displayedHeroTime = heroVideo.currentTime;
  if (!heroScene.classList.contains('video-frame-ready')) {
    heroScene.classList.remove('has-end-poster');
    heroScene.classList.add('video-frame-ready');
  }
  if (!cutoutContext) return;
  // Preserve the silhouette at the render's native resolution before CSS scales it.
  const width = heroVideo.videoWidth;
  const height = heroVideo.videoHeight;
  if (heroCutout.width !== width || heroCutout.height !== height) {
    heroCutout.width = width;
    heroCutout.height = height;
    cutoutTime = -1;
  }
  if (cutoutTime === displayedHeroTime) return;
  try {
    cutoutContext.drawImage(heroVideo, 0, 0, width, height);
    const frame = cutoutContext.getImageData(0, 0, width, height);
    robotLeftEdge = maskHeroPixels(frame.data, width, height);
    cutoutContext.putImageData(frame, 0, 0);
    cutoutTime = displayedHeroTime;
    if (!heroScene.classList.contains('cutout-ready')) heroScene.classList.add('cutout-ready');
  } catch (error) {
    // Keep the original video visible if the browser cannot read its pixels.
    if (error.name === 'SecurityError') cutoutContext = null;
    robotLeftEdge = null;
    heroScene.classList.remove('cutout-ready');
  }
}
function showHeroFallback() {
  if (heroUnavailable) return;
  heroUnavailable = true;
  heroVideo.setAttribute('aria-label', 'BotSquared robot');
  heroScene.classList.remove('cutout-ready', 'has-end-poster');
  configureMotion();
}
heroVideo.addEventListener('error', showHeroFallback, true);
heroVideo.addEventListener('seeked', drawHeroCutout);

// Photo slider. The track scrolls natively, so touch and trackpads work both ways.
// A copy of the photos on each side lets it loop: at rest, it hops back to the middle set.
function setUpSlider(slider) {
  const track = slider.querySelector('.slider-track');
  const count = slider.querySelector('.slider-count');
  const status = slider.querySelector('.slider-status');
  const caption = slider.querySelector('.slider-caption');
  const toggle = slider.querySelector('.slider-toggle');
  const originals = [...track.children];
  const total = originals.length;
  const copies = () => originals.map(slide => {
    const copy = slide.cloneNode(true);
    copy.inert = true;
    return copy;
  });
  track.prepend(...copies());
  track.append(...copies());
  const slides = [...track.children];
  let centers = [];
  let measured = '';
  let loop = 0;
  let current = -1;
  // The photo a button press is heading for, so quick presses add up.
  let goal = null;
  let drag = null;
  let touching = false;
  let touchLeft = 0;
  let restTimer = 0;
  let frame = 0;
  // The photos drift by themselves, and wait a while after a visitor moves them.
  let playing = !motionReduced;
  let visible = false;
  let heldUntil = 0;
  let driftFrame = 0;
  let driftLeft = null;
  let driftStart = 0;
  let driftTime = 0;

  const size = () => `${track.clientWidth} ${track.clientHeight}`;
  function nearest(left = track.scrollLeft) {
    let best = 0;
    centers.forEach((center, i) => { if (Math.abs(center - left) < Math.abs(centers[best] - left)) best = i; });
    return best;
  }
  function select(index) {
    const photo = index % total;
    if (photo === current) return;
    const first = current < 0;
    current = photo;
    slides.forEach((slide, i) => slide.classList.toggle('is-current', i % total === photo));
    count.textContent = `${photo + 1} / ${total}`;
    caption.textContent = originals[photo].querySelector('figcaption').textContent;
    if (first) return;
    if (!motionReduced) caption.animate({ opacity: [0, 1] }, 500);
    // Screen readers hear about moves the visitor made, not the drift.
    if (driftLeft === null) status.textContent = `Photo ${photo + 1} of ${total}: ${caption.textContent}`;
  }
  function hold() {
    heldUntil = performance.now() + 5000;
    driftLeft = null;
  }
  function canDrift(time) {
    const focused = document.activeElement;
    const keyboardInUse = focused !== toggle && slider.contains(focused) && focused.matches(':focus-visible');
    return time > heldUntil && !drag && !touching && goal === null && !keyboardInUse && measured === size();
  }
  function drift(time) {
    driftFrame = 0;
    if (!playing || !visible) {
      driftLeft = null;
      return;
    }
    driftFrame = requestAnimationFrame(drift);
    if (!canDrift(time)) {
      driftLeft = null;
      return;
    }
    if (driftLeft === null) {
      driftLeft = track.scrollLeft;
      driftStart = driftTime = time;
      track.classList.add('is-free');
    }
    // About 25 seconds a photo on a laptop, easing in from a standstill.
    const speed = Math.max(18, Math.min(50, track.clientWidth * .033)) * smooth(clamp((time - driftStart) / 1500));
    driftLeft += speed * Math.min(time - driftTime, 64) / 1000;
    driftTime = time;
    if (driftLeft >= centers[total * 2]) driftLeft -= loop;
    track.scrollLeft = driftLeft;
  }
  function startDrift() {
    if (!driftFrame) driftFrame = requestAnimationFrame(drift);
  }
  function setPlaying(value) {
    playing = value;
    heldUntil = 0;
    toggle.classList.toggle('is-paused', !playing);
    toggle.setAttribute('aria-label', playing ? 'Pause the moving photos' : 'Play the moving photos');
    startDrift();
  }
  function goTo(index) {
    // Hop one whole set before running out of copies; the photos on screen don't change.
    const hop = index < 2 ? total : index > slides.length - 3 ? -total : 0;
    if (hop) track.scrollLeft += Math.sign(hop) * loop;
    goal = index + hop;
    track.scrollTo({ left: centers[goal], behavior: motionReduced ? 'instant' : 'smooth' });
    waitForRest();
  }
  function rest() {
    if (drag || touching || driftLeft !== null || measured !== size()) return;
    const index = nearest();
    if (Math.abs(centers[index] - track.scrollLeft) > 2) {
      // The browser finishes its own snapping; a mouse drag is finished here.
      if (track.classList.contains('is-free')) goTo(index);
      return;
    }
    goal = null;
    const middle = total + index % total;
    if (middle !== index) track.scrollLeft = centers[middle];
    track.classList.remove('is-free');
    select(middle);
  }
  function waitForRest() {
    clearTimeout(restTimer);
    restTimer = setTimeout(rest, 150);
  }
  function measureSlides() {
    centers = slides.map(slide => slide.offsetLeft + slide.offsetWidth / 2 - track.clientWidth / 2);
    loop = slides[total].offsetLeft - slides[0].offsetLeft;
    measured = size();
    goal = null;
    driftLeft = null;
    track.scrollLeft = centers[total + Math.max(0, current)];
  }

  track.addEventListener('scroll', () => {
    waitForRest();
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      // Resizing also scrolls the track; keep the photo until it is measured again.
      if (measured === size()) select(nearest());
    });
  }, { passive: true });
  track.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    goal = null;
    hold();
  }, { passive: true });
  track.addEventListener('touchstart', () => {
    touching = true;
    touchLeft = track.scrollLeft;
    goal = null;
    driftLeft = null;
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(type => track.addEventListener(type, event => {
    touching = event.touches.length > 0;
    // Scrolling the page past the photos shouldn't stop them.
    if (track.scrollLeft === touchLeft && track.classList.contains('is-free')) return;
    hold();
    waitForRest();
  }, { passive: true }));

  // Touch scrolls the track by itself; a mouse needs dragging added.
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button) return;
    goal = null;
    hold();
    drag = { x: event.clientX, left: track.scrollLeft, from: nearest(), moved: false, lastX: event.clientX, lastTime: event.timeStamp, speed: 0 };
    track.setPointerCapture(event.pointerId);
    track.classList.add('is-free', 'is-dragging');
    track.scrollLeft = drag.left;
  });
  track.addEventListener('pointermove', event => {
    if (!drag) return;
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.speed = drag.speed * .6 + (drag.lastX - event.clientX) / elapsed * .4;
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    if (Math.abs(event.clientX - drag.x) > 5) drag.moved = true;
    let left = drag.left + drag.x - event.clientX;
    // A long drag loops too.
    const hop = left < centers[1] ? 1 : left > centers[slides.length - 2] ? -1 : 0;
    if (hop) {
      drag.left += hop * loop;
      drag.from += hop * total;
      left += hop * loop;
    }
    track.scrollLeft = left;
  });
  function endDrag(event) {
    if (!drag) return;
    const { from, moved, speed, lastTime } = drag;
    drag = null;
    hold();
    track.classList.remove('is-dragging');
    if (!moved) {
      // Clicking a photo at the side brings it to the middle.
      const clicked = slides.findIndex(slide => {
        const box = slide.getBoundingClientRect();
        return event.clientX >= box.left && event.clientX <= box.right;
      });
      goTo(clicked < 0 || event.type === 'pointercancel' ? nearest() : clicked);
      return;
    }
    const flick = event.timeStamp - lastTime < 80 ? speed : 0;
    let index = nearest();
    // A short, quick flick turns to the next photo, and only that one.
    if (index === from && Math.abs(flick) > .35) index += Math.sign(flick);
    goTo(index);
  }
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  const step = direction => {
    hold();
    goTo((goal ?? nearest()) + direction);
  };
  toggle.addEventListener('click', () => setPlaying(!playing));
  motionPreference.addEventListener('change', event => setPlaying(!event.matches));
  slider.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => step(Number(button.dataset.step))));
  track.addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    step(direction);
  });

  slider.classList.add('slider-ready');
  select(total);
  setPlaying(playing);
  new ResizeObserver(measureSlides).observe(track);
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    startDrift();
  }).observe(track);
  // Photos past the edges are clipped, so fetch them before they are needed.
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    track.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    observer.disconnect();
  }, { rootMargin: '100% 0px' }).observe(slider);
}
setUpSlider(document.querySelector('.slider'));

const lineup = document.querySelector('.lineup');
const lineupStage = document.querySelector('.lineup-stage');
const lineupRobots = [...document.querySelectorAll('.lineup-robot')];
const lineupButtons = [...document.querySelectorAll('.lineup-index button')];
const lineupMarker = document.querySelector('.lineup-marker');
const navLinks = [...navigation.querySelectorAll('a[href^="#"]')];
const sections = navLinks.map(link => document.querySelector(link.getAttribute('href')));
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
let frameRequest = 0;
let lastTime = 0;
let heroProgress = 0;
let lineupProgress = 0;
let lineupDirection = 0;
let scrollIdle = true;
let scrollTimer = 0;
// A visitor who stops between two robots sees the nearer one finish parking.
let settle = 0;
let settleTo = 0;
let currentRobot = -1;
let animated = false;
let heroAnimated = false;
let geometry = {};
let painted = {};
let videoProgress = 0;
// The first part brings the scene into view; the rest is reserved for playback.
const heroEntryScreens = 0.6;
// Frame 68 is the right-hand stop. Give the initial travel extra scroll distance.
const videoTravelEnd = 67 / 24;
const videoTravelWeight = 1.7;
// The robot holds at the right edge through frame 80, then starts its turn.
const videoSpinStart = 80 / 24;

// Leftmost silhouette pixel in a 320px-wide copy of the clip, every six frames.
// Local file previews can display the clip while denying canvas pixel access.
const travelEdges = [0, 0, 0, 0, 12, 51, 88, 120, 148, 170, 185, 191];
function recordedRobotEdge(time) {
  const sample = Math.min(time * 24 / 6, travelEdges.length - 1);
  const index = Math.floor(sample);
  const next = travelEdges[Math.min(index + 1, travelEdges.length - 1)];
  return (travelEdges[index] + (next - travelEdges[index]) * (sample - index)) / 320;
}

function startHeroVideo() {
  if (heroVideo.preload === 'auto') return;
  heroVideo.preload = 'auto';
  // Changing preload can start the request synchronously. Don't restart it.
  if (!heroVideo.readyState && heroVideo.networkState !== HTMLMediaElement.NETWORK_LOADING) heroVideo.load();
}

function seekHeroVideo() {
  if (!heroAnimated || !Number.isFinite(heroVideo.duration) || heroVideo.readyState < 2 || heroVideo.seeking) return;
  // Keep only the latest scroll position while the decoder completes a seek.
  const lastFrame = Math.max(0, heroVideo.duration - 1 / 24);
  const travelEnd = Math.min(videoTravelEnd, lastFrame);
  const weightedTime = videoProgress * (lastFrame + travelEnd * (videoTravelWeight - 1));
  const targetTime = weightedTime <= travelEnd * videoTravelWeight
    ? weightedTime / videoTravelWeight
    : travelEnd + weightedTime - travelEnd * videoTravelWeight;
  const frameTime = Math.round(targetTime * 24) / 24;
  if (Math.abs(heroVideo.currentTime - frameTime) > 1 / 48) heroVideo.currentTime = frameTime;
}
heroVideo.addEventListener('loadedmetadata', requestRender);
// Seek before painting so a visitor returning from below never sees frame zero.
heroVideo.addEventListener('loadeddata', seekHeroVideo);
heroVideo.addEventListener('loadeddata', drawHeroCutout);
heroVideo.addEventListener('loadeddata', requestRender);
heroVideo.addEventListener('seeked', seekHeroVideo);
heroVideo.addEventListener('seeked', requestRender);

function selectRobot(index) {
  if (index === currentRobot) return;
  currentRobot = index;
  lineupRobots.forEach((item, i) => item.classList.toggle('is-current', i === index));
  lineupButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

const smooth = value => value * value * (3 - 2 * value);

function renderLineup(delta) {
  const last = lineupRobots.length - 1;
  const step = Math.max(0, lineupProgress) * last;
  const index = Math.min(last - 1, Math.floor(step));
  // Each robot holds at center stage before the next one drives in.
  const position = index + clamp((step - index - 0.22) / 0.56);
  const nearest = Math.round(position);
  if (settle === 0) settleTo = nearest;
  const gap = settleTo - position;
  if (Math.abs(gap) < 0.001) settle = 0;
  else if (scrollIdle && settleTo === nearest) settle = Math.min(1, settle + delta / 700);
  // Keep the pose when scrolling on toward it; let go when scrolling away.
  else if (gap * lineupDirection <= 0 || settleTo !== nearest) settle = Math.max(0, settle - delta / 260);
  const shown = position + gap * smooth(settle);
  // The first robot arrives while the stage is still sliding into view.
  const arrival = clamp(1 + lineupProgress * geometry.lineupRange / geometry.lineupEntry);
  const scene = shown + arrival;
  if (painted.scene !== scene) {
    painted.scene = scene;
    const from = Math.min(last - 1, Math.floor(shown));
    const travel = shown - from;
    const lean = Math.sin((arrival < 1 ? arrival : travel) * Math.PI * 2) * 2.4;
    lineupRobots.forEach((item, i) => {
      // One robot pulls away slowly as the next one brakes, so they pass like a convoy.
      let d = i < from ? -1 : 1;
      if (i === from) d = -(travel ** 1.5);
      if (i === from + 1) d = (1 - travel) ** 1.5;
      if (i === 0 && arrival < 1) d = (1 - arrival) ** 1.5;
      item.style.setProperty('--d', d.toFixed(4));
      item.classList.toggle('is-offstage', Math.abs(d) >= 1);
      item.style.setProperty('--lean', Math.abs(d) < 1 ? lean.toFixed(3) : '0');
    });
    const start = geometry.lineupTabs[from];
    const end = geometry.lineupTabs[from + 1];
    const slide = smooth(travel);
    lineupMarker.style.transform = `translateX(${start.left + (end.left - start.left) * slide}px) scaleX(${start.width + (end.width - start.width) * slide})`;
    selectRobot(Math.round(shown));
  }
  return !scrollIdle || Math.abs(gap) < 0.001 ? settle > 0 && settle < 1 : settle < 1;
}

function showRobot(index) {
  if (!animated) return;
  const top = geometry.lineupTop - geometry.header + geometry.lineupRange * index / (lineupRobots.length - 1);
  window.scrollTo({ top, behavior: 'smooth' });
}

function measure() {
  const y = window.scrollY;
  const videoBounds = heroVideo.getBoundingClientRect();
  // Typography and offsets share the video's native coordinate space on every screen.
  const videoScale = videoBounds.width / 1280;
  hero.style.setProperty('--scene-unit', `${videoScale}px`);
  const rootStyle = getComputedStyle(root);
  const heroBounds = hero.getBoundingClientRect();
  const nameBounds = heroTeamName.getBoundingClientRect();
  // Repaint the same scroll position when the viewport or font metrics change.
  painted = {};
  geometry = {
    header: parseFloat(rootStyle.getPropertyValue('--header')),
    heroTop: heroBounds.top + y,
    // A link to #team leaves the scroll padding visible above the heading.
    heroExit: Math.round(heroBounds.bottom + y - (parseFloat(rootStyle.scrollPaddingTop) || 0)),
    heroRange: Math.max(1, hero.offsetHeight - heroStage.offsetHeight),
    heroStageHeight: heroStage.offsetHeight,
    heroEntryRange: heroStage.offsetHeight * heroEntryScreens,
    videoLeft: videoBounds.left,
    videoWidth: videoBounds.width,
    videoScale,
    nameLeft: nameBounds.left,
    nameWidth: nameBounds.width,
    lineupTop: lineup.getBoundingClientRect().top + y,
    lineupRange: Math.max(1, lineup.offsetHeight - lineupStage.offsetHeight),
    lineupEntry: window.innerHeight * 0.8,
    lineupTabs: lineupButtons.map(button => ({ left: button.offsetLeft, width: button.offsetWidth })),
    sections: sections.map(section => section.getBoundingClientRect().top + y),
    pageRange: Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
  };
  drawHeroCutout();
}

function renderEntrance() {
  const entrance = clamp(heroProgress * geometry.heroRange / geometry.heroEntryRange);
  if (painted.entrance === entrance) return;
  painted.entrance = entrance;
  hero.style.setProperty('--title-y', `${-entrance * 100}px`);
  hero.style.setProperty('--title-scale', String(1 - entrance * 0.06));
  hero.style.setProperty('--title-opacity', String(clamp(1 - entrance * 1.6)));
  hero.style.setProperty('--photo-y', `${(1 - entrance) * geometry.heroStageHeight * 0.48}px`);
  hero.style.setProperty('--hint-opacity', String(clamp(1 - entrance * 2)));
  if (heroContent.inert !== (entrance > 0.63)) heroContent.inert = entrance > 0.63;
}

function renderIdentity() {
  if (painted.time === displayedHeroTime && painted.edge === robotLeftEdge) return;
  painted.time = displayedHeroTime;
  painted.edge = robotLeftEdge;
  // Reveal directly against the robot's silhouette as it moves across the name.
  const edge = robotLeftEdge ?? recordedRobotEdge(displayedHeroTime);
  const revealEdge = geometry.videoLeft + edge * geometry.videoWidth;
  const nameReveal = displayedHeroTime >= videoTravelEnd ? 1
    : clamp((revealEdge - geometry.nameLeft) / Math.max(1, geometry.nameWidth));
  const spinReveal = clamp((displayedHeroTime - videoSpinStart) / 0.75);
  const spinEase = spinReveal * spinReveal * (3 - 2 * spinReveal);
  // Let the number finish its reveal, then leave a short beat before the button.
  const learnMoreReveal = clamp((displayedHeroTime - videoSpinStart - 0.95) / 0.65);
  const learnMoreEase = learnMoreReveal * learnMoreReveal * (3 - 2 * learnMoreReveal);
  hero.style.setProperty('--name-mask', `${(1 - nameReveal) * 100}%`);
  hero.style.setProperty('--name-opacity', String(clamp(nameReveal * 4)));
  hero.style.setProperty('--name-rise', `${-spinEase * 24 * geometry.videoScale}px`);
  hero.style.setProperty('--number-opacity', String(spinEase));
  hero.style.setProperty('--learn-more-opacity', String(learnMoreEase));
  hero.style.setProperty('--learn-more-y', `${(1 - learnMoreEase) * 24 * geometry.videoScale}px`);
  heroLearnMore.classList.toggle('is-revealed', learnMoreEase > 0);
  if (heroLearnMore.inert !== (learnMoreEase < 0.95)) heroLearnMore.inert = learnMoreEase < 0.95;
}

// Below zero, the stage is still on its way up the screen.
function lineupTarget(y) {
  return clamp((y + geometry.header - geometry.lineupTop) / geometry.lineupRange, -geometry.lineupEntry / geometry.lineupRange);
}

function requestRender() {
  if (!frameRequest) frameRequest = requestAnimationFrame(render);
}
function render(time) {
  frameRequest = 0;
  const y = window.scrollY;
  const vh = window.innerHeight;
  const delta = lastTime ? Math.min(time - lastTime, 64) : 16;
  lastTime = time;
  const smoothing = 1 - Math.exp(-delta / 75);
  const approachingHero = y < painted.y && y < geometry.heroExit + vh;
  const heroDistance = y + geometry.header - geometry.heroTop;
  const targetHero = clamp(heroDistance / geometry.heroRange);
  const targetLineup = lineupTarget(y);
  heroProgress += (targetHero - heroProgress) * smoothing;
  lineupDirection = Math.sign(targetLineup - lineupProgress) || lineupDirection;
  lineupProgress += (targetLineup - lineupProgress) * smoothing;
  if (painted.y !== y) {
    painted.y = y;
    readingProgress.style.setProperty('--read-progress', String(clamp(y / geometry.pageRange)));
  }

  if (heroAnimated) {
    // Use the entrance to buffer before the first scroll-driven video frame.
    if (heroDistance > 1 && (y < geometry.heroExit || approachingHero)) startHeroVideo();
    videoProgress = clamp((heroProgress * geometry.heroRange - geometry.heroEntryRange) / (geometry.heroRange - geometry.heroEntryRange));
    // Reuse the native poster while the decoder opens at the end of the story.
    if (!heroScene.classList.contains('video-frame-ready')) {
      const showEnd = videoProgress >= .72;
      if (painted.poster !== showEnd) {
        painted.poster = showEnd;
        heroScene.classList.toggle('has-end-poster', showEnd);
        displayedHeroTime = showEnd ? 191 / 24 : 0;
      }
    }
    seekHeroVideo();

    renderEntrance();
    renderIdentity();
  }
  const settling = animated && renderLineup(delta);
  let currentSection = -1;
  geometry.sections.forEach((top, i) => { if (y + vh * 0.4 >= top) currentSection = i; });
  navLinks.forEach((link, i) => {
    link.classList.toggle('is-active', i === currentSection);
    if (i === currentSection) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  if ((heroAnimated && Math.abs(targetHero - heroProgress) > 0.0003) || (animated && Math.abs(targetLineup - lineupProgress) > 0.0003) || settling) requestRender();
  // A later, unrelated frame shouldn't inherit the time spent at rest.
  else lastTime = 0;
}

function configureMotion() {
  heroAnimated = !motionReduced && !heroUnavailable;
  animated = !motionReduced && !shortScreen.matches;
  heroVideo.controls = motionReduced && !heroUnavailable;
  heroVideo.pause();
  root.classList.toggle('motion-ready', !motionReduced);
  root.classList.toggle('hero-motion', heroAnimated);
  root.classList.toggle('lineup-moving', animated);
  heroContent.inert = false;
  currentRobot = -1;
  measure();
  heroProgress = clamp((scrollY + geometry.header - geometry.heroTop) / geometry.heroRange);
  lineupProgress = lineupTarget(scrollY);
  settle = 0;
  lastTime = 0;
  requestRender();
}
lineupButtons.forEach((button, index) => button.addEventListener('click', () => showRobot(index)));
// Tabbing to a robot that is still offstage brings it in.
lineupRobots.forEach((item, index) => item.addEventListener('focusin', () => {
  if (index !== currentRobot) showRobot(index);
}));
// Phones can also swipe sideways between robots; vertical swipes still scroll.
let swipe = null;
lineupStage.addEventListener('pointerdown', event => {
  swipe = event.pointerType === 'mouse' || !event.isPrimary ? null : { x: event.clientX, y: event.clientY };
});
lineupStage.addEventListener('pointercancel', () => { swipe = null; });
lineupStage.addEventListener('pointerup', event => {
  if (!swipe) return;
  const x = event.clientX - swipe.x;
  const y = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(x) < 44 || Math.abs(x) < Math.abs(y) * 1.4) return;
  showRobot(clamp(currentRobot - Math.sign(x), 0, lineupRobots.length - 1));
});
// Offstage robots are clipped, so fetch them before they are needed.
new IntersectionObserver((entries, observer) => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  lineup.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
  observer.disconnect();
}, { rootMargin: '120% 0px' }).observe(lineup);
window.addEventListener('scroll', () => {
  scrollIdle = false;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    scrollIdle = true;
    requestRender();
  }, 170);
  requestRender();
}, { passive: true });
window.addEventListener('resize', configureMotion, { passive: true });
window.addEventListener('load', () => { measure(); requestRender(); });
window.addEventListener('pageshow', event => {
  if (event.persisted) return;
  if (opensAtHero()) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    videoProgress = 0;
    seekHeroVideo();
  } else {
    // Sticky scene heights are finalized now, so section links land in the right place.
    hashTarget()?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  configureMotion();
});
motionPreference.addEventListener('change', event => {
  motionReduced = event.matches;
  configureMotion();
});
shortScreen.addEventListener('change', configureMotion);
document.fonts.ready.then(() => { measure(); requestRender(); });
configureMotion();
if (heroVideo.error) showHeroFallback();
