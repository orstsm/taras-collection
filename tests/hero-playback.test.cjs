const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){
 const listeners={},events={},attrs={};let intersection,blocked=true,calls=0;
 const video={paused:true,dataset:{src:'film.mp4'},hasAttribute:()=>!!video.src,pause(){video.paused=true},play(){calls++;if(blocked)return Promise.reject(Error('NotAllowedError'));video.paused=false;return Promise.resolve()},addEventListener:(n,f)=>events[n]=f};
 const button={setAttribute:(k,v)=>attrs[k]=v,getAttribute:k=>attrs[k],addEventListener:(n,f)=>events['button:'+n]=f};
 const home={hidden:false};const document={hidden:false,querySelector:s=>({'#hero-media':{},'#crystal-video':video,'#motion-toggle':button,'#home':home})[s],addEventListener:(n,f)=>listeners[n]=f};
 const window={IntersectionObserver:true,addEventListener:(n,f)=>listeners[n]=f};
 vm.runInNewContext(fs.readFileSync('js/hero-crystals.js','utf8'),{document,window,matchMedia:()=>({matches:false,addEventListener(){}}),IntersectionObserver:class{constructor(f){intersection=f}observe(){}}});
 return {video,attrs,events,listeners,show:()=>intersection([{isIntersecting:true}]),allow:()=>blocked=false,calls:()=>calls};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('Blocked autoplay recovers on a gesture without clicking the player',async()=>{const s=setup();s.show();await flush();assert.equal(s.attrs['aria-label'],'Play crystal video');s.allow();s.listeners.touchend({target:{closest:()=>null}});await flush();assert.equal(s.video.paused,false);assert.equal(s.attrs['aria-label'],'Pause crystal video');});
test('An explicit viewer pause survives ordinary gestures and page restoration',async()=>{const s=setup();s.allow();s.show();await flush();s.events['button:click']();const calls=s.calls();s.listeners.touchend({target:{closest:()=>null}});s.listeners.pageshow();await flush();assert.equal(s.video.paused,true);assert.equal(s.calls(),calls);});
test('A blocked attempt retries when the page becomes active again',async()=>{const s=setup();s.show();await flush();s.allow();s.listeners.pageshow();await flush();assert.equal(s.video.paused,false);});
