(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sequence = document.querySelector('.sequence');
  const frame = sequence.querySelector('.frame');
  const intro = frame.querySelector('.opening');
  const scatter = [...intro.querySelectorAll('.scatter img')];
  const first = frame.querySelector('.opening-match');
  const photo = first.querySelector('.portrait');
  const copy = first.querySelector('.copy');
  const scratch = photo.querySelector('.scratch');
  const ball = frame.querySelector('.live');
  const strip = new Image();
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = (p, a, b) => {
    const u = clamp((p - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  let start, distance, from, to, active, pending, previous;
  let mouse = 0, drift = 0;
  // The title and the printed photo are both ordinary page content.
  // Only overlap them when the full first chapter fits below the header.
  function measure() {
    const header = document.querySelector('.site-header').offsetHeight;
    active = !motion.matches && !navigator.connection?.saveData &&
      first.firstElementChild.offsetHeight + 85 < intro.offsetHeight &&
      innerHeight - header >= 430;
    document.body.classList.toggle('playing', active);
    previous = null;
    intro.removeAttribute('style');
    first.removeAttribute('style');
    copy.removeAttribute('style');
    photo.removeAttribute('style');
    scratch.removeAttribute('style');
    scatter.forEach(img => img.removeAttribute('style'));
    ball.hidden = !active;
    if (!active) return;
    const origin = frame.getBoundingClientRect();
    function centre(selector) {
      const element = frame.querySelector(selector);
      const rect = element.getBoundingClientRect();
      return {x: rect.left + rect.width/2 - origin.left,
        y: rect.top + rect.height/2 - origin.top, d: element.offsetWidth};
    }
    from = centre('.letter');
    to = centre('.catch');
    start = sequence.getBoundingClientRect().top + scrollY - header;
    distance = sequence.getBoundingClientRect().height - origin.height;
    render();
  }

  function render() {
    pending = false;
    if (!active) return;
    const p = clamp((scrollY - start) / distance);
    if (previous === p && Math.abs(mouse - drift) < .01) return;
    previous = p;
    const leave = ease(p, .015, .4);
    const arrive = ease(p, .2, .67);
    const words = ease(p, .28, .72);
    intro.style.opacity = 1 - leave;
    intro.style.visibility = leave === 1 ? 'hidden' : 'visible';
    first.style.visibility = arrive === 0 ? 'hidden' : 'visible';
    first.style.opacity = arrive;
    copy.style.transform = 'translateY(' + (42 * (1 - words)) + 'px)';
    copy.style.opacity = words;
    photo.style.translate = '0 ' + (12 * (1 - arrive)) + '%';
    scratch.style.opacity = ease(p, .79, .98);

    if (leave < 1) {
      drift += (mouse - drift) * .13;
      scatter.forEach((img, i) => {
        const depth = [1, .88, .52, .78, .22, .18][i];
        img.style.setProperty('--fall', (leave * depth * 27) + 'vh');
        img.style.setProperty('--sway', (drift * depth * 15) + 'px');
        img.style.setProperty('--spin', (depth * ((i%2 ? 1 : -1) * 85 * leave + drift * 4)) + 'deg');
      });
      if (Math.abs(mouse - drift) > .01) schedule();
    }
    // Follow a short parabolic arc, then dissolve into the actual ball in hand.
    const t = ease(p, 0, .84);
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t - 4 * t * (1 - t) * from.d * .78;
    const d = from.d + (to.d - from.d) * ease(p, .19, .83);
    ball.style.transform = 'translate3d(' + (x - d/2) + 'px,' + (y - d/2) + 'px,0) scale(' + d/180 + ')';
    ball.style.opacity = 1 - ease(p, .82, .93);
    // Use the local Blender turntable only during the hand-off.
    const rotating = t > 0 && t < 1;
    if (rotating && !strip.src) {
      strip.src = 'assets/decode/spin.webp';
      strip.decode().then(() => {
        ball.style.backgroundImage = 'url(' + strip.src + ')';
        previous = null;
        schedule();
      }).catch(() => {}); // Keep the green still if the strip cannot load.
    }
    ball.classList.toggle('spinning', rotating && !!ball.style.backgroundImage);
    const index = Math.round(t * 48) % 48;
    ball.style.backgroundPosition = (index % 8) * 100/7 + '% ' + Math.floor(index/8) * 20 + '%';
  }

  function schedule() {
    if (pending || !active) return;
    pending = true;
    requestAnimationFrame(render);
  }
  frame.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || previous > .35) return;
    mouse = e.clientX / innerWidth * 2 - 1;
    schedule();
  });
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  motion.addEventListener('change', measure);
  document.fonts.ready.then(measure);
  measure();

  // Two prints from the classroom and a short album from the second qualifier.
  function stack(container, controls, initial) {
    const photos = [...container.querySelectorAll('figure')];
    const buttons = [...controls.querySelectorAll('button')];
    const counter = controls.querySelector('span');
    const targets = buttons.map(button => (button.getAttribute('aria-controls') || '').split(' '));
    let current, touch;
    function show(i) {
      current = (i + photos.length) % photos.length;
      photos.forEach((item, j) => item.setAttribute('aria-hidden', String(current !== j)));
      if (counter) counter.textContent = (current + 1) + ' / ' + photos.length;
      else buttons.forEach((button, j) => {
        const [photo, explanation] = targets[j];
        const selected = photo === photos[current].id;
        button.setAttribute('aria-pressed', String(selected));
        document.getElementById(explanation).setAttribute('aria-hidden', String(!selected));
      });
    }
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => {
        if (counter) show(current + (i ? 1 : -1));
        else show(photos.findIndex(item => item.id === targets[i][0]));
      });
    });
    controls.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
      if (!counter) controls.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    });
    if (!counter) photos.forEach((photo, i) => photo.addEventListener('click', () => show(i)));
    container.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') touch = e;
    });
    container.addEventListener('pointerup', e => {
      if (touch?.pointerId !== e.pointerId) return;
      const dx = e.clientX - touch.clientX;
      if (Math.abs(dx) > Math.max(42, Math.abs(e.clientY - touch.clientY))) {
        show(current + (dx < 0 ? 1 : -1));
      }
      touch = null;
    });
    container.classList.add('stacked');
    controls.hidden = false;
    show(initial);
  }
  stack(document.querySelector('.desk'), document.querySelector('.switch'), 1);
  stack(document.querySelector('.prints'), document.querySelector('.browse'), 0);

  const cad = document.querySelector('#drawing');
  if ('IntersectionObserver' in window && !motion.matches) {
    const placed = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      cad.classList.add('placed');
      placed.disconnect();
    }, {threshold: .36});
    placed.observe(cad);
    const pair = document.querySelector('.pair');
    const together = new IntersectionObserver(([entry]) => {
      // A direct jump to the match record can skip the closing animation.
      const past = entry.boundingClientRect.top < 0;
      if (!past && entry.intersectionRatio < .85) return;
      entry.target.classList.remove('apart');
      if (!past) entry.target.classList.add('arriving');
      together.disconnect();
    }, {threshold: [0, .85], rootMargin: '0px 0px -106px'});
    pair.classList.add('apart');
    together.observe(pair);
    const marks = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('marked');
        marks.unobserve(entry.target);
      }
    }, {threshold: .38});
    document.querySelectorAll('.detail svg, .board').forEach(note => {
      note.classList.add('waiting');
      marks.observe(note);
    });
  }
})();
