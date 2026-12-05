const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup({blocked=true,reduced=false}={}){
 const listeners={},events={},classes=new Set();let intersection,calls=0;
 const preference={matches:reduced,addEventListener:(n,f)=>events.preference=f};
 const media={classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}};
 const video={paused:true,dataset:{src:'film.mp4'},hasAttribute:()=>!!video.src,pause(){video.paused=true;events.pause?.()},play(){calls++;if(blocked)return Promise.reject(Error('NotAllowedError'));video.paused=false;events.playing?.();return Promise.resolve()},addEventListener:(n,f)=>events[n]=f};
 const control={addEventListener:(n,f)=>events.control=f};
 const home={hidden:false};const document={hidden:false,querySelector:s=>({'#hero-media':media,'#crystal-video':video,'#hero-motion':control,'#home':home})[s],addEventListener:(n,f)=>listeners[n]=f};
 const window={IntersectionObserver:true,addEventListener:(n,f)=>listeners[n]=f};
 vm.runInNewContext(fs.readFileSync('js/hero-crystals.js','utf8'),{document,window,matchMedia:()=>preference,IntersectionObserver:class{constructor(f){intersection=f}observe(){}}});
 return {video,classes,control,document,events,listeners,preference,show:value=>intersection([{isIntersecting:value}]),allow:()=>blocked=false,calls:()=>calls};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('Starts muted inline playback immediately without controls or interaction',async()=>{const s=setup({blocked:false});await flush();assert.equal(s.calls(),1);assert.equal(s.video.muted,true);assert.equal(s.video.playsInline,true);assert.equal(s.video.controls,false);assert.equal(s.classes.has('is-playing'),true);});
test('Blocked autoplay keeps the still visible and recovers on touch',async()=>{const s=setup();await flush();assert.equal(s.classes.has('is-playing'),false);s.allow();s.listeners.touchend();await flush();assert.equal(s.video.paused,false);assert.equal(s.classes.has('is-playing'),true);});
test('Stops offscreen and resumes on return',async()=>{const s=setup({blocked:false});await flush();s.show(false);assert.equal(s.video.paused,true);assert.equal(s.classes.has('is-playing'),false);s.show(true);await flush();assert.equal(s.video.paused,false);});
test('Retries blocked autoplay when page becomes active',async()=>{const s=setup();await flush();s.allow();s.listeners.pageshow();await flush();assert.equal(s.classes.has('is-playing'),true);});
test('Reduced motion retains the still image',async()=>{const s=setup({blocked:false,reduced:true});await flush();s.listeners.touchend();assert.equal(s.calls(),0);assert.equal(s.classes.has('is-playing'),false);});
test('The pause control stays paused after scrolling and refocusing the page', async () => {
 const s = setup({blocked:false});
 await flush();
 s.events.control();
 s.show(false);
 s.show(true);
 s.listeners.focus();
 await flush();
 assert.equal(s.control.textContent,'Play animation');
 assert.equal(s.video.paused,true);
 assert.equal(s.calls(),1);
 s.events.control();
 await flush();
 assert.equal(s.control.textContent,'Pause animation');
 assert.equal(s.video.paused,false);
});
