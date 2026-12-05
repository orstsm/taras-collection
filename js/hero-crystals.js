/* Use the same looping footage as an animated image if inline video cannot play. */
const media = document.querySelector('#hero-media');
const home = document.querySelector('#home');
const video = document.querySelector('#crystal-video');
const image = document.querySelector('#crystal-fallback');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const stillSource = image.getAttribute('src');
const loopSource = image.dataset.loopSrc;

let visible = true;
let pending = false;
let attempt = 0;
let fallbackTimer;
let imageFailed = false;

video.muted = true;
video.defaultMuted = true;
video.playsInline = true;
video.controls = false;

function wantsMotion() {
 return visible && !document.hidden && !home.hidden && !motion.matches;
}

function showImage(animated) {
 const source = animated && !imageFailed ? loopSource : stillSource;
 if (image.getAttribute('src') !== source) image.src = source;
}

function useFallback() {
 clearTimeout(fallbackTimer);
 media.classList.remove('is-playing');
 showImage(wantsMotion());
}

function allowTimeForVideo() {
 clearTimeout(fallbackTimer);
 fallbackTimer = setTimeout(useFallback, 1500);
}

function sync() {
 if (!wantsMotion()) {
  ++attempt;
  pending = false;
  video.pause();
  useFallback();
  return;
 }
 if (video.error) {
  useFallback();
  return;
 }
 if (pending || !video.paused) return;

 const current = ++attempt;
 pending = true;
 allowTimeForVideo();
 if (!video.hasAttribute('src')) video.src = video.dataset.src;
 video.play().then(() => {
  if (current === attempt) pending = false;
 }).catch(() => {
  if (current !== attempt) return;
  pending = false;
  useFallback();
 });
}

video.addEventListener('playing', () => {
 if (!wantsMotion()) {
  sync();
  return;
 }
 clearTimeout(fallbackTimer);
 media.classList.add('is-playing');
 showImage(false);
});
video.addEventListener('pause', useFallback);
video.addEventListener('error', () => {
 pending = false;
 useFallback();
});
video.addEventListener('waiting', () => {
 if (wantsMotion() && media.classList.contains('is-playing')) allowTimeForVideo();
});
image.addEventListener('error', () => {
 if (image.getAttribute('src') !== loopSource) return;
 imageFailed = true;
 showImage(false);
});

motion.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
document.addEventListener('touchend', sync, { passive: true });
document.addEventListener('click', sync);
document.addEventListener('keydown', sync);
window.addEventListener('pageshow', sync);
window.addEventListener('focus', sync);
window.addEventListener('tara:viewchange', sync);
sync();

if ('IntersectionObserver' in window) {
 new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
 }, { threshold: .01 }).observe(media);
}
