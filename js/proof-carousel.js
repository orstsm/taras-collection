/* One continuous row; originals remain keyboard accessible, loop copies omitted from keyboard order. */
(() => {
 const row=document.querySelector('#proof-grid'),control=document.querySelector('#proof-motion');
 let paused=false,interacting=false,visible=false,raf=0,previous=0,position=0,span=0;
 const icon=play=>play?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
 function sync(){control.innerHTML=icon(paused);control.setAttribute('aria-label',paused?'Play customer stories':'Pause customer stories');control.setAttribute('aria-pressed',String(paused));if(!raf)raf=requestAnimationFrame(tick);}
 function tick(now){raf=0;if(paused||interacting||!visible||document.hidden||!span){previous=0;return;}position+=previous?Math.min(now-previous,60)*.022:0;previous=now;if(position>=span)position-=span;row.scrollLeft=position;raf=requestAnimationFrame(tick);}
 function measure(){const copy=row.querySelector('[data-loop-copy]');span=copy?copy.offsetLeft-row.firstElementChild.offsetLeft:0;position=row.scrollLeft;sync();}
 function setup(){row.querySelectorAll('[data-loop-copy]').forEach(x=>x.remove());const originals=[...row.children];for(const child of originals){const copy=child.cloneNode(true);copy.dataset.loopCopy='';copy.setAttribute('aria-hidden','true');copy.querySelectorAll('a,button').forEach(el=>el.tabIndex=-1);row.append(copy);}control.hidden=originals.length<2;row.scrollLeft=0;position=0;measure();}
 control.onclick=()=>{paused=!paused;position=row.scrollLeft;sync();};
 row.addEventListener('pointerdown',()=>{interacting=true;sync();});
 window.addEventListener('pointerup',()=>{interacting=false;position=row.scrollLeft;sync();});
 window.addEventListener('pointercancel',()=>{interacting=false;position=row.scrollLeft;sync();});
 row.addEventListener('scroll',()=>{if(interacting)position=row.scrollLeft;},{passive:true});
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.05}).observe(row);
 new ResizeObserver(measure).observe(row);
 document.addEventListener('visibilitychange',sync);window.addEventListener('tara:proofs-rendered',setup);
 if(row.children.length)setup();
})();
