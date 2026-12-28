// Leave the real title in place so the scroll animation can measure it normally.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (location.hash || reduced.matches || navigator.connection?.saveData ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;

  const root = document.documentElement;
  const events = new AbortController();
  const {signal} = events;
  const film = document.createElement('div');
  const code = document.createElement('span');
  // Shuffle at 24 Hz independently of the letter reveals.
  const shuffleMs = 1000 / 24;
  const lockAt = [460, 790, 1080, 1375, 1625, 1875];
  const decodedAt = lockAt.at(-1) + 85;
  const revealAt = decodedAt + 80;
  const end = revealAt + 550;
  let frame;
  let timeout = setTimeout(finish, 1500);

  function finish() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    events.abort();
    film.remove();
    code.remove();
    root.classList.remove('deciphering', 'decoded');
    root.style.removeProperty('--reveal');
  }

  root.classList.add('deciphering');
  for (const name of ['scroll', 'wheel', 'touchmove', 'keydown', 'pagehide', 'hashchange', 'focusin']) {
    window.addEventListener(name, finish, {passive:true, signal});
  }
  reduced.addEventListener('change', finish, {signal});
  document.addEventListener('DOMContentLoaded', start, {once:true, signal});

  function start() {
    if (scrollY || location.hash || reduced.matches) return finish();
    clearTimeout(timeout);
    timeout = setTimeout(finish, end + 850);
    film.className = 'decipher-film';
    film.innerHTML = '<button type="button">Skip intro <svg width="17" height="14" viewBox="0 0 17 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 7h13M9 1l6 6-6 6"/></svg></button>';
    document.body.prepend(film);
    film.addEventListener('click', finish, {signal});
    window.addEventListener('resize', finish, {signal});

    // Let the font space the changing text naturally. Once the first letter
    // locks in, keep the word flush with the original heading.
    const title = document.getElementById('title');
    code.className = 'cipher';
    code.setAttribute('aria-hidden', 'true');
    title.append(code);
    const o = document.createElement('span');
    o.className = 'letter';
    o.textContent = 'o';

    const word = title.getAttribute('aria-label');
    const cycles = ['BPRGQH', '5au83c', 'QGEBPS', '068239', 'acbsnu', '3826590'];
    const started = performance.now();
    let previous = -1;
    function draw(now) {
      const ms = Math.max(0, now-started);
      if (ms >= end || scrollY) return finish();
      const step = Math.floor(ms / shuffleMs);
      if (step !== previous && ms < decodedAt) {
        const text = ms < 170 ? '#22829' : cycles.map((chars, i) =>
          ms >= lockAt[i] ? word[i] : chars[step % chars.length]
        ).join('');
        code.classList.toggle('shuffling', ms < lockAt[0]);
        if (ms >= lockAt[3]) code.replaceChildren(text.slice(0,3), o, text.slice(4));
        else code.textContent = text;
        previous = step;
      }
      if (ms >= decodedAt) {
        root.classList.add('decoded');
        const t = Math.max(0, Math.min(1, (ms-revealAt)/540));
        root.style.setProperty('--reveal', 1-(1-t)**3);
      }
      frame = requestAnimationFrame(draw);
    }
    draw(started);
  }
})();
