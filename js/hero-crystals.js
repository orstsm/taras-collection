/* Native compositor animation: no WebGL startup, external library or per-frame JS. */
const media=document.querySelector('#hero-media'),button=document.querySelector('#motion-toggle');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let paused=preference.matches,visible=false;
function sync(){
 media.classList.toggle('crystals-running',visible&&!document.hidden&&!document.querySelector('#home').hidden&&!paused);
 button.innerHTML=paused?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
 button.setAttribute('aria-label',paused?'Play crystal animation':'Pause crystal animation');button.setAttribute('aria-pressed',String(paused));button.title=button.getAttribute('aria-label');button.hidden=false;
}
button.addEventListener('click',()=>{paused=!paused;sync();});
preference.addEventListener('change',()=>{paused=preference.matches;sync();});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.05}).observe(media);
document.addEventListener('visibilitychange',sync);window.addEventListener('tara:viewchange',sync);sync();
