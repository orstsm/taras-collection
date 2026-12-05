const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');

function setup({ blocked = false, reduced = false, loading = false } = {}) {
 const listeners = {}, events = {}, imageEvents = {}, classes = new Set();
 const timers = new Map();
 const still = 'poster.webp', loop = 'loop.webp';
 let intersection, calls = 0, nextTimer = 0;
 const preference = { matches: reduced, addEventListener: (_, listener) => { events.preference = listener; } };
 const media = { classList: {
  add: name => classes.add(name),
  remove: name => classes.delete(name),
  contains: name => classes.has(name)
 }};
 const image = {
  src: still,
  dataset: { loopSrc: loop },
  getAttribute() { return this.src; },
  addEventListener(name, listener) { imageEvents[name] = listener; }
 };
 const video = {
  paused: true,
  dataset: { src: 'film.mp4' },
  hasAttribute() { return Boolean(this.src); },
  pause() {
   if (this.paused) return;
   this.paused = true;
   events.pause?.();
  },
  play() {
   calls++;
   if (blocked) return Promise.reject(new Error('NotAllowedError'));
   if (loading) return new Promise(() => {});
   this.paused = false;
   events.playing?.();
   return Promise.resolve();
  },
  addEventListener(name, listener) { events[name] = listener; }
 };
 const home = { hidden: false };
 const elements = { '#hero-media': media, '#crystal-video': video, '#crystal-fallback': image, '#home': home };
 const document = { hidden: false, querySelector: selector => elements[selector],
  addEventListener: (name, listener) => { listeners[name] = listener; } };
 const observer = class {
  constructor(listener) { intersection = listener; }
  observe() {}
 };
 const window = { IntersectionObserver: observer,
  addEventListener: (name, listener) => { listeners[name] = listener; } };
 vm.runInNewContext(fs.readFileSync(require.resolve('../js/hero-crystals.js'), 'utf8'), {
  document, window, matchMedia: () => preference, IntersectionObserver: observer,
  setTimeout(listener) { timers.set(++nextTimer, listener); return nextTimer; },
  clearTimeout(id) { timers.delete(id); }
 });
 return {
  video, classes, document, events, image, imageEvents, listeners, preference, still, loop,
  show: value => intersection([{ isIntersecting: value }]),
  allow: () => { blocked = false; },
  calls: () => calls,
  expireTimers: () => { for (const timer of [...timers.values()]) timer(); }
 };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test('Starts muted inline playback without controls or interaction', async () => {
 const s = setup();
 await flush();
 assert.equal(s.calls(), 1);
 assert.equal(s.video.muted, true);
 assert.equal(s.video.playsInline, true);
 assert.equal(s.video.controls, false);
 assert.equal(s.classes.has('is-playing'), true);
 assert.equal(s.image.src, s.still);
});

test('Blocked autoplay starts the animated image automatically and recovers on touch', async () => {
 const s = setup({ blocked: true });
 await flush();
 assert.equal(s.classes.has('is-playing'), false);
 assert.equal(s.image.src, s.loop);
 s.allow();
 s.listeners.touchend();
 await flush();
 assert.equal(s.video.paused, false);
 assert.equal(s.classes.has('is-playing'), true);
 assert.equal(s.image.src, s.still);
});

test('Slow video startup switches to the animated image without waiting for a gesture', () => {
 const s = setup({ loading: true });
 assert.equal(s.image.src, s.still);
 s.expireTimers();
 assert.equal(s.image.src, s.loop);
});

test('Video stops offscreen and resumes on return', async () => {
 const s = setup();
 await flush();
 s.show(false);
 assert.equal(s.video.paused, true);
 assert.equal(s.image.src, s.still);
 s.show(true);
 await flush();
 assert.equal(s.video.paused, false);
 assert.equal(s.classes.has('is-playing'), true);
});

test('Retries blocked autoplay when the page becomes active', async () => {
 const s = setup({ blocked: true });
 await flush();
 s.allow();
 s.listeners.pageshow();
 await flush();
 assert.equal(s.classes.has('is-playing'), true);
});

test('Reduced motion retains the still image, even when motion was already playing', async () => {
 const s = setup({ reduced: true });
 s.listeners.touchend();
 await flush();
 assert.equal(s.calls(), 0);
 const active = setup({ blocked: true });
 await flush();
 assert.equal(active.image.src, active.loop);
 active.preference.matches = true;
 active.events.preference();
 assert.equal(active.image.src, active.still);
 assert.equal(active.classes.has('is-playing'), false);
});

test('A missing animated image restores the poster', async () => {
 const s = setup({ blocked: true });
 await flush();
 s.imageEvents.error();
 assert.equal(s.image.src, s.still);
 s.listeners.focus();
 await flush();
 assert.equal(s.image.src, s.still);
});

test('The hero contains looping media and no playback button', () => {
 const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
 const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)[0];
 assert.doesNotMatch(hero, /<button\b|<video[^>]+\bcontrols\b/);
 assert.match(hero, /<video[^>]+\bautoplay muted loop playsinline\b/);

 const relative = hero.match(/data-loop-src="([^"]+)"/)[1];
 const animation = fs.readFileSync(require.resolve('../' + relative));
 assert.equal(animation.toString('ascii', 0, 4), 'RIFF');
 assert.equal(animation.toString('ascii', 8, 12), 'WEBP');
 const frames = new Set();
 let loopCount;
 for (let offset = 12; offset + 8 <= animation.length;) {
  const tag = animation.toString('ascii', offset, offset + 4);
  const length = animation.readUInt32LE(offset + 4);
  if (tag === 'ANIM') loopCount = animation.readUInt16LE(offset + 12);
  if (tag === 'ANMF') {
   frames.add(createHash('sha256').update(animation.subarray(offset + 24, offset + 8 + length)).digest('hex'));
  }
  offset += 8 + length + length % 2;
 }
 assert.equal(loopCount, 0);
 assert.ok(frames.size > 1, 'The loop must contain visibly different source frames');
});
