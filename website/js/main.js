// QLOCKIT website behaviour: mobile menu, scroll reveal, footer year,
// links to the ordering web app, and partner / contact forms.

// Where customers order. This is the Expo web build of the mobile app
// (mobile/ -> `npm run deploy:web`). Change it here if the address changes.
const APP_URL = 'https://qlockit.pages.dev';
// Inbox that receives partner sign-ups and contact messages.
const CONTACT_EMAIL = 'hello@qlockit.in';

document.addEventListener('DOMContentLoaded', () => {
  // Mobile menu
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  if (header && toggle) {
    toggle.addEventListener('click', () => {
      const open = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    header.querySelectorAll('.nav-links a').forEach((a) =>
      a.addEventListener('click', () => {
        header.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      })
    );
  }

  // Links to the ordering app
  document.querySelectorAll('[data-app-link]').forEach((a) => {
    const path = a.getAttribute('data-app-link') || '';
    a.href = APP_URL + path;
  });
  document.querySelectorAll('[data-contact-email]').forEach((a) => {
    a.href = 'mailto:' + CONTACT_EMAIL;
    if (!a.textContent.trim()) a.textContent = CONTACT_EMAIL;
  });

  // Hero search: open the app's Nearby screen
  const search = document.querySelector('#hero-search');
  if (search) {
    search.addEventListener('submit', (e) => {
      e.preventDefault();
      window.location.href = APP_URL + '/nearby';
    });
  }

  // Footer year
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  // Reveal on scroll
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add('visible'));
  }

  // Forms: no server yet, so they open the visitor's email app with the details filled in.
  document.querySelectorAll('form[data-mail-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const data = new FormData(form);
      const subject = form.getAttribute('data-mail-form');
      const body = Array.from(data.entries())
        .map(([k, v]) => `${k}: ${String(v).trim()}`)
        .join('\n');
      window.location.href =
        'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      if (msg) {
        msg.classList.remove('error');
        msg.textContent = 'Your email app has opened with the details. Press send and we will get back to you within 24 hours.';
      }
    });
  });
});
