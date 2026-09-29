/* Load the supplied film only when visible; preserve viewer playback choices. */
const media=document.querySelector('#hero-media'),video=document.querySelector('#crystal-video'),button=document.querySelector('#motion-toggle');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let paused=preference.matches,visible=false,attempt=0;
video.muted=true;
function label(){
 button.innerHTML=paused?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
 button.setAttribute('aria-label',paused?'Play crystal video':'Pause crystal video');button.setAttribute('aria-pressed',String(paused));button.title=button.getAttribute('aria-label');button.hidden=false;
}
function sync(){
 const run=visible&&!document.hidden&&!document.querySelector('#home').hidden&&!paused;
 const current=++attempt;label();
 if(!run){video.pause();return;}
 if(!video.hasAttribute('src'))video.src=video.dataset.src;
 video.play().catch(()=>{if(current!==attempt)return;paused=true;label();});
}
button.addEventListener('click',()=>{paused=!paused;sync();});
preference.addEventListener('change',()=>{paused=preference.matches;sync();});
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.05}).observe(media);
else visible=true;
video.addEventListener('error',()=>{paused=true;label();button.title='Video could not load. Try playing again.';});
document.addEventListener('visibilitychange',sync);window.addEventListener('tara:viewchange',sync);sync();
