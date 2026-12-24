'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* mobile menu */
const menu = $('.menu'), nav = $('.nav');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
  document.body.style.overflow = open ? 'hidden' : '';
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});
matchMedia('(min-width:961px)').addEventListener('change', () => setMenu(false));

/* services: "Learn more" buttons and links such as #svc-gst open the matching detail dialog */
const openService = (id) => {
  const d = document.getElementById(id);
  if (!d || d.tagName !== 'DIALOG') return false;
  if (!d.open) d.showModal();
  return true;
};
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) { openService(opener.dataset.open); return; }
  const link = e.target.closest('a[href^="#svc-"]');
  if (link && openService(link.hash.slice(1))) { e.preventDefault(); return; }
  const cta = e.target.closest('dialog [data-close]');
  if (cta) {
    const d = cta.closest('dialog'), pick = $('#service');
    if (pick) pick.value = d.dataset.service;
    d.close();
  }
});
$$('dialog.svc').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
const openFromHash = () => { if (location.hash.startsWith('#svc-')) openService(location.hash.slice(1)); };
addEventListener('hashchange', openFromHash);
openFromHash();

/* services rail: arrows move one card and switch off at either end */
const rail = $('.rail');
if (rail) {
  const prev = $('.rail-prev'), next = $('.rail-next');
  const step = () => rail.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap);
  const move = (dir) => rail.scrollBy({ left: dir * step(), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  const sync = () => {
    prev.disabled = rail.scrollLeft <= 4;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
  };
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
}

/* scroll: hero photo clears, then each story photo slides over the last */
const stage = $('.hero-stage');
if (stage) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const hero = $('.hero'), scenes = $$('.story-text article'), photos = $$('.story-photos img');
  const clamp = (n) => Math.min(1, Math.max(0, n));
  let queued = false;
  const draw = () => {
    queued = false;
    const vh = innerHeight;
    const room = hero.offsetHeight - stage.offsetHeight;
    stage.style.setProperty('--p', still.matches || room <= 0 ? 0 : clamp((scrollY - hero.offsetTop) / room));
    scenes.forEach((s, i) => {
      const p = clamp((vh - s.getBoundingClientRect().top) / (vh * 0.75));
      photos[i].style.setProperty('--p', still.matches ? Math.round(p) : p);
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  draw();
}

/* numbers count up once on first view; the HTML already holds the final values */
const counters = $$('[data-count]');
if (counters.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const run = (el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), plus = el.textContent.endsWith('+') ? '+' : '';
    const t0 = performance.now(), ms = 1800;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), ease = 1 - (1 - k) ** 3;
      el.textContent = Math.round(from + (to - from) * ease) + plus;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { seen.unobserve(e.target); run(e.target); }
  }), { threshold: 0.6 });
  counters.forEach((el) => seen.observe(el));
}

/* contact form */
const form = $('#enquiry');
if (form) {
  const status = $('.status'), button = form.querySelector('button');
  const checks = {
    name: [(v) => v.length >= 2, 'Enter your full name.'],
    email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Enter an email address like name@company.com.'],
    phone: [(v) => /^[+()\d\s.-]+$/.test(v) && v.replace(/\D/g, '').length >= 10, 'Enter a phone number with at least 10 digits.'],
    service: [(v) => v !== '', 'Choose a service, or "Not sure yet".'],
    message: [(v) => v.length >= 10, 'Describe what you need in a sentence or two.'],
  };
  const check = (key) => {
    const field = form.elements[key], ok = checks[key][0](field.value.trim());
    field.setAttribute('aria-invalid', !ok);
    $('#' + key + '-err').textContent = ok ? '' : checks[key][1];
    return ok;
  };
  Object.keys(checks).forEach((key) => {
    form.elements[key].addEventListener('change', () => check(key));
  });
  const say = (bad, title, text) => {
    const strong = document.createElement('strong');
    strong.textContent = title;
    status.className = 'status full' + (bad ? ' bad' : '');
    status.replaceChildren(strong, text);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const wrong = Object.keys(checks).filter((key) => !check(key));
    if (wrong.length) { form.elements[wrong[0]].focus(); return; }
    const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
    button.disabled = true;
    button.textContent = 'Sending enquiry';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      /* a static host can answer 200 with HTML, so only the Worker's own reply counts as sent */
      const reply = await res.json();
      if (!res.ok || reply.ok !== true) throw new Error(reply.error || res.status);
      form.reset();
      say(false, 'Thank you for contacting Vighnajith Advisories.', 'We have received your enquiry. Our team will review it and contact you shortly.');
    } catch (err) {
      console.error('Enquiry not sent:', err);
      const body = `Name: ${data.name}\nPhone: ${data.phone}\nCompany: ${data.company}\nService: ${data.service}\n\n${data.message}`;
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = 'mailto:vijay@vighnajith.com?subject=' + encodeURIComponent('Website enquiry: ' + data.service) + '&body=' + encodeURIComponent(body);
      link.textContent = 'Send it from your own email';
      say(true, 'Your enquiry was not sent.', '');
      status.append(link, ' (your details are already filled in) and our team will contact you.');
    }
    button.disabled = false;
    button.textContent = 'Send enquiry';
    status.focus();
  });
}
