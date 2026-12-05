/* Decorative film: reveal only during playback, with a still-image fallback. */
const media=document.querySelector('#hero-media'),video=document.querySelector('#crystal-video');
const control=document.querySelector('#hero-motion');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let visible=true,pending=false,attempt=0,manualPlayback=null;
video.muted=true;video.defaultMuted=true;video.playsInline=true;video.controls=false;
function wantsPlayback(){
 return visible&&!document.hidden&&!document.querySelector('#home').hidden
  &&(manualPlayback??!preference.matches);
}
function updateControl(){
 if(!control)return;
 control.hidden=false;
 control.textContent=video.paused&&!pending?'Play animation':'Pause animation';
}
function sync(){
 if(!wantsPlayback()){++attempt;pending=false;video.pause();media.classList.remove('is-playing');updateControl();return;}
 if(pending||!video.paused)return;
 if(!video.hasAttribute('src'))video.src=video.dataset.src;
 const current=++attempt;pending=true;video.muted=true;
 updateControl();
 video.play().then(()=>{if(current!==attempt)return;pending=false;updateControl();}).catch(()=>{
  if(current!==attempt)return;
  pending=false;media.classList.remove('is-playing');updateControl();
 });
}
control?.addEventListener('click',()=>{
 manualPlayback=video.paused&&!pending;
 sync();
});
// A browser may require a real gesture, including inside Messenger on iOS.
function retry(){if(video.paused&&wantsPlayback())sync();}
document.addEventListener('touchend',retry,{passive:true});document.addEventListener('click',retry);document.addEventListener('keydown',retry);
preference.addEventListener('change',()=>{
 if(preference.matches&&manualPlayback===true)manualPlayback=null;
 sync();
});
video.addEventListener('playing',()=>{if(wantsPlayback())media.classList.add('is-playing');else sync();});
video.addEventListener('pause',()=>{media.classList.remove('is-playing');updateControl();});
video.addEventListener('error',()=>{pending=false;media.classList.remove('is-playing');updateControl();});
video.addEventListener('canplay',sync);
document.addEventListener('visibilitychange',sync);window.addEventListener('pageshow',sync);window.addEventListener('focus',sync);window.addEventListener('tara:viewchange',sync);
sync();
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.01}).observe(media);
