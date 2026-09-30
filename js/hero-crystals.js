/* A blocked autoplay attempt is not a viewer's decision to pause. */
const media=document.querySelector('#hero-media'),video=document.querySelector('#crystal-video'),button=document.querySelector('#motion-toggle');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let userPaused=preference.matches,visible=false,blocked=false,pending=false,attempt=0;
video.muted=true;video.defaultMuted=true;video.playsInline=true;
function wantsPlayback(){return visible&&!document.hidden&&!document.querySelector('#home').hidden&&!userPaused;}
function label(){
 const stopped=userPaused||blocked;
 button.innerHTML=stopped?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
 button.setAttribute('aria-label',stopped?'Play crystal video':'Pause crystal video');button.setAttribute('aria-pressed',String(userPaused));button.title=blocked?'Your browser paused autoplay. Tap to play.':button.getAttribute('aria-label');button.hidden=false;
}
function sync(){
 if(!wantsPlayback()){++attempt;pending=false;video.pause();label();return;}
 if(pending)return;
 if(!video.hasAttribute('src'))video.src=video.dataset.src;
 if(!video.paused){blocked=false;label();return;}
 const current=++attempt;pending=true;video.muted=true;
 video.play().then(()=>{if(current!==attempt)return;pending=false;blocked=false;label();}).catch(()=>{if(current!==attempt)return;pending=false;blocked=true;label();});
 label();
}
button.addEventListener('click',()=>{userPaused=(blocked||video.paused)?false:true;blocked=false;sync();});
// Retry in a genuine gesture when iOS requires one, without undoing an explicit pause.
function retry(event){if(event.target.closest?.('#motion-toggle'))return;if(blocked&&wantsPlayback())sync();}
document.addEventListener('touchend',retry,{passive:true});document.addEventListener('click',retry);document.addEventListener('keydown',retry);
preference.addEventListener('change',()=>{userPaused=preference.matches;blocked=false;sync();});
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.01}).observe(media);else visible=true;
video.addEventListener('canplay',()=>{if(wantsPlayback())sync();});
video.addEventListener('playing',()=>{blocked=false;label();});
video.addEventListener('error',()=>{pending=false;blocked=true;label();button.title='Video could not load. Tap to retry.';});
document.addEventListener('visibilitychange',sync);window.addEventListener('pageshow',sync);window.addEventListener('focus',sync);window.addEventListener('tara:viewchange',sync);sync();
