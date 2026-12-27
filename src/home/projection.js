const root = document.documentElement;
const theater = document.querySelector('.theater');
const tour = document.querySelector('.tour');
const menu = document.querySelector('.menu');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width:800px)');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
for (const event of ['pointerdown', 'focusin']) {
  document.addEventListener(event, e => {
    if (!e.target.closest('header')) setMenu(false);
  });
}

menu.hidden = false;
root.classList.add('enhanced');

// Normal page scroll drives the approach. Cache the distance between resizes.
let distance, pending, previous;
function project() {
  pending = false;
  const t = still.matches ? 0 : Math.min(1,Math.max(0,scrollY / distance));
  if (previous === t) return;
  previous = t;
  const start = small.matches ? 77/94 : .78;
  const drive = t*t*(3-2*t);
  theater.style.setProperty('--scale', start + (1-start)*drive);
  theater.style.setProperty('--drive', drive);
}
function measure() {
  distance = Math.max(1,tour.getBoundingClientRect().top + scrollY - 48);
  previous = undefined;
  project();
}
new ResizeObserver(measure).observe(document.querySelector('.intro'));
window.addEventListener('resize',measure);
still.addEventListener('change',measure);
window.addEventListener('scroll', () => {
  if (!pending) {
    pending = true;
    requestAnimationFrame(project);
  }
},{passive:true});
measure();
