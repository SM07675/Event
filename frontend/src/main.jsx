import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { getStoredToken } from './services/sessionStorage.js';
import './index.css';

function setupLiquidGlassOptics() {
  if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    document.addEventListener('pointermove', (event) => {
      const surface = event.target.closest('.liquid, .liquid-panel');
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty('--x', `${event.clientX - rect.left}px`);
      surface.style.setProperty('--y', `${event.clientY - rect.top}px`);
    });
  }

  const supportsLens =
    'SVGFEDisplacementMapElement' in window &&
    'SVGFEImageElement' in window &&
    'chrome' in window &&
    CSS.supports('backdrop-filter', 'url(#lens) blur(8px)') &&
    !window.matchMedia('(prefers-reduced-transparency: reduce)').matches;

  if (!supportsLens) return;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  svg.appendChild(defs);
  document.body.appendChild(svg);

  // Only the single navigation shell uses this lens. Retire its old size on resize.
  let currentLens;
  const makeLens = (width, height, radius) => {
    const key = `${width}-${height}-${Math.round(radius)}`;
    if (currentLens?.key === key) return currentLens.id;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const pixels = ctx.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const dx = Math.min(width - radius, Math.max(radius, x + 0.5)) - x - 0.5;
        const dy = Math.min(height - radius, Math.max(radius, y + 0.5)) - y - 0.5;
        const length = Math.hypot(dx, dy);
        const strength = (110 * Math.max(0, 1 - (radius - length) / Math.min(16, radius)) ** 1.6) / (length || 1);
        const offset = (y * width + x) * 4;
        pixels.data[offset] = 128 + dx * strength;
        pixels.data[offset + 1] = 128 + dy * strength;
        pixels.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const id = `liquid-lens-${key}`;
    defs.insertAdjacentHTML(
      'beforeend',
      `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" width="100%" height="100%" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>`,
    );
    if (currentLens) document.getElementById(currentLens.id)?.remove();
    currentLens = { key, id };
    return id;
  };

  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const w = target.offsetWidth;
      const h = target.offsetHeight;
      if (!w || !h) continue;
      const radius = Math.min(w / 2, h / 2, parseFloat(getComputedStyle(target).borderTopLeftRadius) || 24);
      const id = makeLens(w, h, radius);
      if (id) {
        target.style.setProperty('--lens', `url(#${id})`);
        target.classList.add('refract');
      }
    }
  });

  const attach = () => {
    document.querySelectorAll('.app-nav-shell').forEach((el) => observer.observe(el));
  };
  attach();
  new MutationObserver(attach).observe(document.getElementById('root'), { childList: true, subtree: true });
}

if (document.body.id === 'home') {
  // Account access is still verified by the protected route.
  const syncAccount = () => {
    const link = document.querySelector('nav .avatar');
    const hasSession = Boolean(getStoredToken());
    link.textContent = hasSession ? 'Account' : 'Sign in';
    link.setAttribute('aria-label', link.textContent);
    link.href = hasSession ? '/events' : '/login';
  };
  syncAccount();
  window.addEventListener('pageshow', syncAccount);
  window.addEventListener('storage', syncAccount);
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  setupLiquidGlassOptics();
}
