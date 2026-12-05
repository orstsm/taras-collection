/* User-controlled horizontal scrolling keeps each story in the normal focus order. */
(() => {
 const row = document.querySelector('#proof-grid');
 const controls = document.querySelector('#proof-controls');
 const previous = document.querySelector('#proof-previous');
 const next = document.querySelector('#proof-next');
 const preference = matchMedia('(prefers-reduced-motion: reduce)');

 function updateControls(){
  const scrollEnd = row.scrollWidth - row.clientWidth;
  controls.hidden = row.children.length < 2 || scrollEnd <= 1;
  previous.setAttribute('aria-disabled',String(row.scrollLeft <= 1));
  next.setAttribute('aria-disabled',String(row.scrollLeft >= scrollEnd - 1));
 }

 function move(button,direction){
  if(button.getAttribute('aria-disabled')==='true')return;
  const [first,second] = row.children;
  const distance = second.offsetLeft - first.offsetLeft;
  row.scrollBy({left:direction*distance,behavior:preference.matches?'instant':'smooth'});
 }

 previous.addEventListener('click',()=>move(previous,-1));
 next.addEventListener('click',()=>move(next,1));
 row.addEventListener('scroll',updateControls,{passive:true});
 window.addEventListener('tara:proofs-rendered',updateControls);
 window.addEventListener('resize',updateControls);
 window.addEventListener('tara:viewchange',updateControls);
 if('ResizeObserver' in window)new ResizeObserver(updateControls).observe(row);
 updateControls();
})();
