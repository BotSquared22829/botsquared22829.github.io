// The opening is timed; scrolling advances the text inside a pinned stage.
// All copy is local and editable in about.html.
const introMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const introShortScreen = window.matchMedia('(max-height: 500px)');
const siteHeader = document.querySelector('.site-header');
// Skip the opening pause while the thinking animation is commented out.
const introDelay = document.querySelector('.thinking-sequence') ? 5.7 : 0;
const robotStory = document.querySelector('.robot-story');
const robotSteps = [...document.querySelectorAll('[data-robot-step]')];
const robotPhases = ['sketch', 'build', 'compete'];
const robotVideo = document.querySelector('.robot-story-video');
// Frames 1–72 hold the outer plates clear, seat wheels/deck/launcher,
// then close the side assemblies around the wheels, with a
// completed-robot pause. Frames 73–120 turn it as the full-scale BIOBUZZ
// field fades into the close camera view.
const robotAssemblyEnd = 71 / 24;
const robotLastFrame = 119 / 24;
// Materialize the same exploded pose before any parts begin to assemble.
const robotRevealStart = 0.76;
const robotBuildStart = 1.16;
let robotRequestedTime = 0;
let robotVideoStarted = false;
let currentStep = -1;

function seekRobotFrame() {
  if (introMotion.matches || introShortScreen.matches || robotVideo.readyState < 2 || robotVideo.seeking || !Number.isFinite(robotVideo.duration)) return;
  const time = Math.min(robotRequestedTime, Math.max(0, robotVideo.duration - 1 / 24));
  if (Math.abs(robotVideo.currentTime - time) > 1 / 48) {
    robotVideo.currentTime = time;
  } else if (!robotStory.classList.contains('is-build-intro') && !robotStory.classList.contains('has-cad-video')) {
    // Keep the still in view until the decoder catches up to the requested pose.
    robotStory.classList.add('has-cad-video');
  }
}

robotVideo.addEventListener('loadeddata', seekRobotFrame);
robotVideo.addEventListener('seeked', seekRobotFrame);
robotVideo.addEventListener('error', () => {
  robotStory.classList.remove('has-cad-video');
  robotStory.classList.add('has-cad-error');
});

function setRobotProgress(progress, animated = true) {
  const index = Math.min(robotPhases.length - 1, Math.floor(progress));
  if (robotStory.dataset.phase !== robotPhases[index]) robotStory.dataset.phase = robotPhases[index];
  const reveal = Math.max(0, Math.min(1, (progress - robotRevealStart) / (robotBuildStart - robotRevealStart)));
  const blend = animated ? reveal * reveal * (3 - 2 * reveal) : 1;
  robotStory.style.setProperty('--robot-sketch-opacity', 1 - blend);
  robotStory.style.setProperty('--robot-color-visible', blend > 0 ? 1 : 0);
  // A matching still covers the decoder during the dissolve, including when
  // reversing quickly from a later video frame back into the sketch.
  const inBuildIntro = animated && progress <= robotBuildStart;
  robotStory.classList.toggle('is-build-intro', inBuildIntro);
  if ((inBuildIntro || !animated) && robotStory.classList.contains('has-cad-video')) {
    robotStory.classList.remove('has-cad-video');
  }
  // Match each video segment to the scroll distance within its story paragraph.
  // Retain only this latest target while the decoder finishes an earlier seek.
  const build = Math.max(0, Math.min(1, (progress - robotBuildStart) / (2 - robotBuildStart)));
  const compete = Math.max(0, Math.min(1, progress - 2));
  const targetTime = build * robotAssemblyEnd + compete * (robotLastFrame - robotAssemblyEnd);
  robotRequestedTime = Math.round(targetTime * 24) / 24;
  // Buffer while the sketch is visible, before the first build frame is needed.
  if (animated && !robotVideoStarted && progress >= 0.12) {
    robotVideoStarted = true;
    robotVideo.preload = 'auto';
    robotVideo.src = 'assets/about-robot-web.mp4';
  }
  seekRobotFrame();
  const activeStep = animated ? index : -1;
  if (currentStep === activeStep) return;
  currentStep = activeStep;
  robotSteps.forEach((step, stepIndex) => {
    step.classList.toggle('is-complete', animated && stepIndex < index);
    if (animated && stepIndex === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
}

if (!introMotion.matches && !introShortScreen.matches) {
  const stage = document.querySelector('.thinking-stage');
  setRobotProgress(0);
  const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '];
  const preventIntroScroll = event => {
    if (event.type === 'keydown' && !scrollKeys.includes(event.key)) return;
    if (event.type === 'wheel' && event.ctrlKey) return;
    event.preventDefault();
  };
  // A direct section link should be usable while the offscreen intro finishes.
  if (!location.hash || location.hash === '#' || location.hash === '#main') {
    document.documentElement.classList.add('intro-scroll-locked');
    window.addEventListener('wheel', preventIntroScroll, { passive: false });
    window.addEventListener('touchmove', preventIntroScroll, { passive: false });
    window.addEventListener('keydown', preventIntroScroll);
  }

  function unlockIntroScroll() {
    document.documentElement.classList.remove('intro-scroll-locked');
    window.removeEventListener('wheel', preventIntroScroll);
    window.removeEventListener('touchmove', preventIntroScroll);
    window.removeEventListener('keydown', preventIntroScroll);
    document.removeEventListener('focusin', onIntroFocus);
    window.removeEventListener('pagehide', unlockIntroScroll);
  }
  function onIntroFocus(event) {
    if (event.target.id === 'main') unlockIntroScroll();
  }
  function onIntroMotionChange(event) {
    if (!event.matches) {
      if (!introMotion.matches && !introShortScreen.matches) {
        if (!hasScrolled) setRobotProgress(0);
        updateScrollStory();
      }
      return;
    }
    unlockIntroScroll();
    introComplete = true;
    previousProgress = -1;
    setRobotProgress(2, false);
    // Returning to full motion must not restart the introductory text delays.
    groups.forEach(({ tokens }) => tokens.forEach(token => {
      token.style.animation = 'none';
      token.style.opacity = '1';
      token.style.filter = 'none';
      token.style.transform = 'none';
    }));
  }
  introMotion.addEventListener('change', onIntroMotionChange);
  introShortScreen.addEventListener('change', onIntroMotionChange);
  document.addEventListener('focusin', onIntroFocus);
  window.addEventListener('pagehide', unlockIntroScroll);
  // The last intro word finishes 1.6s after the opening pause.
  // Schedule cleanup before setting up the animation so failures cannot trap scrolling.
  window.setTimeout(unlockIntroScroll, (introDelay + 1.6) * 1000);

  const groups = [];
  document.querySelectorAll('[data-stream]').forEach(element => {
    const tokens = [];
    const text = element.textContent.trim();
    const readable = document.createElement('span');
    readable.className = 'stream-readable';
    readable.textContent = text;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const words = text.split(/\s+/);
    words.forEach((word, index) => {
      const token = document.createElement('span');
      token.className = 'stream-word';
      token.textContent = word;
      tokens.push(token);
      visual.append(token);
      if (index < words.length - 1) visual.append(document.createTextNode(' '));
    });
    element.replaceChildren(readable, visual);
    groups.push({ element, tokens, isParagraph: element.matches('p') });
  });
  document.querySelector('.streamed-copy').classList.add('scroll-reveal-ready');
  document.body.classList.add('story-scroll-ready');
  let storyStart;

  function layOutReveal() {
    storyStart = window.scrollY + stage.getBoundingClientRect().top - siteHeader.getBoundingClientRect().height;
    // Only the heading and lead use the wave. Read both before writing delays.
    const lines = groups.filter(group => !group.element.classList.contains('paragraph-fade'));
    const bounds = lines.map(({ tokens }) => tokens.map(token => token.getBoundingClientRect()));
    lines.forEach(({ tokens, isParagraph }, i) => {
      const positions = bounds[i];
      const left = Math.min(...positions.map(position => position.left));
      const top = Math.min(...positions.map(position => position.top));
      const width = Math.max(1, Math.max(...positions.map(position => position.left)) - left);
      const height = Math.max(1, Math.max(...positions.map(position => position.top)) - top);
      tokens.forEach((token, index) => {
        const x = (positions[index].left - left) / width;
        const y = (positions[index].top - top) / height;
        // The opening diagonal wave adapts to the actual text wrapping.
        token.style.setProperty('--stream-delay', `${introDelay + (isParagraph ? 0.75 : 0) + (x * 0.35 + y * 0.65) * 0.65}s`);
      });
    });
  }

  const paragraphs = groups.filter(group => group.isParagraph);
  paragraphs[0].element.classList.add('is-revealed');
  paragraphs.slice(1).forEach(({ element }) => element.classList.add('paragraph-fade'));
  let previousScroll = window.scrollY;
  let previousProgress = -1;
  let scrollIntent = false;
  let hasScrolled = false;
  let introComplete = false;
  let framePending = false;

  function updateScrollStory() {
    if (introMotion.matches || introShortScreen.matches || !hasScrolled || !introComplete) return;
    if (previousProgress < 0) document.body.classList.add('story-has-scrolled');
    const distance = Math.max(0, window.scrollY - storyStart);
    const progress = Math.min(paragraphs.length - 0.001, distance / (window.innerHeight * 0.9));
    if (progress === previousProgress) return;
    previousProgress = progress;
    const active = Math.floor(progress);
    setRobotProgress(progress);
    const fadeProgress = Math.min(1, (progress - active) / 0.62);
    paragraphs.forEach(({ element }, index) => {
      element.classList.toggle('is-revealed', index === active);
      if (index > 0) {
        element.style.setProperty('--paragraph-progress', index === active ? fadeProgress : 0);
      }
    });
  }

  // Browser-restored scroll positions should not start the story on load.
  window.addEventListener('wheel', () => { scrollIntent = true; }, { passive: true });
  window.addEventListener('touchmove', () => { scrollIntent = true; }, { passive: true });
  window.addEventListener('pointerdown', () => { scrollIntent = true; }, { passive: true });
  window.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) scrollIntent = true;
  });
  window.addEventListener('scroll', () => {
    if (scrollIntent && Math.abs(window.scrollY - previousScroll) > 2) hasScrolled = true;
    previousScroll = window.scrollY;
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      updateScrollStory();
    });
  }, { passive: true });

  window.setTimeout(() => {
    introComplete = true;
    updateScrollStory();
  }, introDelay * 1000);
  layOutReveal();
  document.fonts.ready.then(layOutReveal);
  window.addEventListener('resize', () => {
    layOutReveal();
    updateScrollStory();
  }, { passive: true });
}

// Keep each photo and its description together as the awards stage pins.
// Short viewports and reduced motion use the same chapters in normal flow.
const awards = document.querySelector('.about-awards');
const awardsStage = awards.querySelector('.awards-stage');
const awardChapters = [...awards.querySelectorAll('.award-chapter')];
const awardDates = awardChapters.map(chapter => chapter.querySelector('.award-date').dateTime);
let awardsPinned = false;
let awardsFramePending = false;
let activeAward = -1;
let awardsStart = 0;
let awardsTravel = 1;

function updateAwards() {
  const progress = Math.max(0, Math.min(1, (window.scrollY - awardsStart) / awardsTravel));
  const active = awardsPinned ? Math.min(awardChapters.length - 1, Math.floor(progress * awardChapters.length)) : -1;
  if (active === activeAward) return;
  const dateChanged = active >= 0 && activeAward >= 0 && awardDates[activeAward] !== awardDates[active];
  if (dateChanged) awards.style.setProperty('--award-date-direction', active < activeAward ? -1 : 1);
  activeAward = active;
  awardChapters.forEach((chapter, index) => {
    chapter.classList.toggle('is-active', index === active);
    chapter.classList.toggle('is-changing-date', index === active && dateChanged);
    if (!awardsPinned || index === active) chapter.removeAttribute('aria-hidden');
    else if (!chapter.hasAttribute('aria-hidden')) chapter.setAttribute('aria-hidden', 'true');
  });
}

function layoutAwards() {
  const styles = getComputedStyle(awardsStage);
  const neededHeight = awards.querySelector('h2').offsetHeight
    + Math.max(...awardChapters.map(chapter => chapter.offsetHeight))
    + parseFloat(styles.rowGap) + parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
  const availableHeight = window.innerHeight - siteHeader.offsetHeight;
  awardsPinned = !introMotion.matches && neededHeight <= availableHeight;
  awards.classList.toggle('awards-scroll-ready', awardsPinned);
  if (awardsPinned) {
    awardsStart = window.scrollY + awards.getBoundingClientRect().top - siteHeader.getBoundingClientRect().height;
    awardsTravel = Math.max(1, awards.offsetHeight - awardsStage.offsetHeight);
  }
  updateAwards();
}

window.addEventListener('scroll', () => {
  if (awardsFramePending || !awardsPinned) return;
  awardsFramePending = true;
  requestAnimationFrame(() => {
    awardsFramePending = false;
    updateAwards();
  });
}, { passive: true });
window.addEventListener('resize', layoutAwards, { passive: true });
introMotion.addEventListener('change', layoutAwards);
document.fonts.ready.then(layoutAwards);
layoutAwards();

const sponsorFolders = document.querySelector('.sponsor-folders');
const sponsorTabs = [...sponsorFolders.querySelectorAll('[role="tab"]')];
const sponsorProfiles = sponsorTabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

function selectSponsorFolder(selectedTab) {
  sponsorTabs.forEach((tab, index) => {
    const selected = tab === selectedTab;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    sponsorProfiles[index].hidden = !selected;
  });
}

sponsorProfiles.forEach((profile, index) => {
  profile.setAttribute('role', 'tabpanel');
  profile.setAttribute('aria-labelledby', sponsorTabs[index].id);
  profile.tabIndex = 0;
});
const linkedSponsor = sponsorTabs.find(tab => `#${tab.getAttribute('aria-controls')}` === location.hash);
selectSponsorFolder(linkedSponsor ?? sponsorTabs[0]);
sponsorFolders.hidden = false;

sponsorTabs.forEach(tab => tab.addEventListener('click', () => selectSponsorFolder(tab)));
sponsorFolders.addEventListener('keydown', event => {
  const index = sponsorTabs.indexOf(event.target);
  if (index < 0) return;

  let nextIndex;
  switch (event.key) {
    case 'ArrowDown': nextIndex = (index + 1) % sponsorTabs.length; break;
    case 'ArrowUp': nextIndex = (index + sponsorTabs.length - 1) % sponsorTabs.length; break;
    case 'Home': nextIndex = 0; break;
    case 'End': nextIndex = sponsorTabs.length - 1; break;
    default: return;
  }

  event.preventDefault();
  selectSponsorFolder(sponsorTabs[nextIndex]);
  sponsorTabs[nextIndex].focus();
});
