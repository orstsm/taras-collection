/* Customer storefront. No administration or writes to the live catalog. */
(() => {
'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe = value => { try { const u = new URL(value, location.href); return ['https:','http:'].includes(u.protocol) ? u.href : 'assets/brand/icon.jpg'; } catch { return 'assets/brand/icon.jpg'; } };
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const money = n => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:Number(n)%1 ? 2 : 0,maximumFractionDigits:2}).format(n);
const store = window.TaraStore, pricing = window.TaraPricing;
const labels = {shop:'The collection',bracelets:'Bracelets',rings:'Rings',necklaces:'Necklaces',personalized:'Made personal','natural-stones':'Stones & charms',sale:'The sale edit',gemstones:'Gemstones',charms:'Charms',charms_grid:'Charm sets'};
let imageMap = {}, route = {}, selectedSize = '', imageIndex = 0, productId = null, limit = 24, lastListing = '#shop', sheetMode = '', opener = null, toastTimer, livePending = true, expiryTimer, productObserver;
let requestVersion = 0, lastProductsSignature = '', lastPriceSignature = '', suppressDialogBack = false, lastLiveFetch = 0;
const sheet = $('#sheet'), lightbox = $('#lightbox');
const pageSize = 24;
history.scrollRestoration = 'manual';
const imageUrl = p => imageMap[p.images?.[0]] || safe(p.images?.[0] || 'assets/brand/icon.jpg');
const categoryName = p => p.isCustomBase || p.category === 'personalized' ? 'Custom bracelet' : ({bracelets:'Bracelet',rings:'Ring',necklaces:'Necklace',gemstones:'Natural stone',charms:'Charm',charms_grid:'Charm set'}[p.category] || 'Natural stone');
function isBracelet(p) { return !!p.isCustomBase || ['bracelets','personalized'].includes(p.category); }
function sizeLabel(p) {
 if (p.category === 'rings') return 'Ring size';
 if (p.category === 'necklaces') return 'Necklace length';
 return 'Bracelet size';
}
function sizeOptions(p) {
 if (isBracelet(p)) return p.sizes?.length ? p.sizes : store.getStoreInfo().defaultWristSizes;
 return ['rings','necklaces'].includes(p.category) && Array.isArray(p.sizes) ? p.sizes : [];
}
function sizeSelector(p, sizes) {
 if (!sizes.length) return '';
 const label = sizeLabel(p);
 const guide = isBracelet(p) ? '<button data-action="size-guide">Size guide</button>' : '';
 const note = isBracelet(p) ? '<p class="purchase-note" style="margin-top:10px">Unsure of the fit? Send us your wrist measurement before ordering.</p>' : '';
 return `<div id="size-selection"><div class="size-heading"><span>${sizes.length === 1 ? label : 'Choose your ' + label.toLowerCase()}</span>${guide}</div>
 <div class="size-options" role="radiogroup" aria-label="${label}">${sizes.map(size => `<label><input type="radio" name="size" value="${esc(size)}" ${selectedSize === size ? 'checked' : ''}><span>${esc(size)}</span></label>`).join('')}</div>${note}</div>`;
}
const quoteHTML = p => {const q = pricing.quote(p);return `${q.active ? `<del>${money(q.original)}</del>` : ''}<span class="${q.active?'sale-price':''}">${money(q.price)}</span>`;};
function soldHTML(p) { const n=Number(p.soldCount);return Number.isSafeInteger(n)&&n>0?`<p class="sold-count">${n.toLocaleString('en-PH')} sold</p>`:''; }
function renderProofs(proofs) {
 const grid=$('#proof-grid');if(!grid)return;
 const title=p=>{const caption=String(p.caption||'').replace(/^(?:verified\s+)?(?:customer\s+)?transaction\s*(?:#?\d+)?\s*[-–—:]?\s*/i,'').replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu,'').replace(/["“”]+$/,'').trim();if(!/[\p{L}\p{N}]/u.test(caption))return 'A little love from our community';const first=caption.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim()||caption;return first.length>85?first.slice(0,82).replace(/\s+\S*$/,'')+'…':first;};
 grid.innerHTML=(proofs||[]).filter(p=>p.image).map(p=>`<article class="proof-card"><a href="${esc(safe(p.image))}" target="_blank" rel="noopener" aria-label="View customer photo: ${esc(title(p))}"><img src="${esc(safe(p.image))}" alt="${esc(title(p))}" loading="lazy" width="400" height="520"></a><div><p class="proof-kicker">SHARED BY OUR COMMUNITY</p><h3>${esc(title(p))}</h3>${p.link?`<a class="text-link" href="${esc(safe(p.link))}" target="_blank" rel="noopener">Read their story</a>`:''}</div></article>`).join('');
 $('#proof-empty').hidden=!!grid.children.length;
 window.dispatchEvent(new Event('tara:proofs-rendered'));
}
async function refreshProofs(){renderProofs(store.data?.customerProofs);try{const proofs=await window.TaraCatalog.loadProofs();renderProofs(proofs);}catch{ /* Keep the original published proofs available when offline. */ }}
function renderVideos(){const videos=store.getYouTubeShorts().filter(v=>/^[A-Za-z0-9_-]{11}$/.test(v.id));$('#video-grid').innerHTML=videos.map((v,i)=>`<a class="video-card" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" aria-label="Watch ${esc(v.title)} on YouTube (opens a new tab)" style="--video-delay:${i*.12}s"><div class="video-image"><img src="https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg" alt="" loading="lazy" decoding="async" data-video-thumbnail="${v.id}" width="1280" height="720"><span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 5 10 7-10 7Z"/></svg></span></div><strong>${esc(v.title)}</strong><span>Watch on YouTube</span></a>`).join('');$('#leslie-videos').hidden=!videos.length;}

function cards(products) {
 return products.map(p => {const q=pricing.quote(p);const available=pricing.available(p);return `<article class="product-card"><a href="?item=${encodeURIComponent(p.id)}" data-product="${esc(p.id)}"><div class="product-photo">${!available?'<span class="badge">Sold out</span>':q.active?`<span class="badge sale">${q.discount}% off</span>`:''}<img src="${esc(imageUrl(p))}" alt="${esc(p.name)}" width="480" height="600" loading="lazy" decoding="async"></div><p class="category-label">${esc(categoryName(p))}</p><h3>${esc(p.name)}</h3><div class="price">${quoteHTML(p)}</div>${soldHTML(p)}</a></article>`;}).join('');
}
function toast(message) {$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,5500);}
function parseRoute() {
 const url=new URL(location.href), [name, query='']=url.hash.slice(1).split('?'), params=new URLSearchParams(query);
 return {name:labels[name]?name:'home',anchor:['story','questions','customer-proofs'].includes(name)?name:null,id:url.searchParams.get('item'),q:params.get('q')||'',status:params.get('status')||'all',min:params.get('min')||'',max:params.get('max')||'',material:params.get('material')||'',sort:params.get('sort')||'featured'};
}
function routeURL(next) {const p=new URLSearchParams();for(const key of ['q','status','min','max','material','sort']) if(next[key] && !['all','featured'].includes(next[key]))p.set(key,next[key]);return `#${next.name==='home'?'shop':next.name}${p.size?'?'+p:''}`;}
function navigate(url, {replace=false,scroll=true,focusProduct=null}={}) {
 if(url.startsWith('#'))url=location.pathname+url;
 const hadOverlay=history.state?.overlay==='sheet';
 const listing = !$('#catalog').hidden ? { limit, focusProduct } : null;
 history.replaceState({...history.state,scroll:scrollY,listing},'',location.href);
 const listingBack = Boolean(listing && focusProduct && !replace && !hadOverlay);
 history[replace||hadOverlay?'replaceState':'pushState']({scroll:0,listingBack},'',url);
 renderRoute();if(scroll)window.scrollTo({top:0,behavior:'instant'});
}
function focusCatalogProduct(id) {
 if (!id) return;
 $$('#catalog-grid [data-product]').find(link => link.dataset.product === id)?.focus({preventScroll:true});
}
function renderRoute(restore=false) {
 route=parseRoute();limit=restore ? history.state?.listing?.limit || pageSize : pageSize;closeSheet(false);lightbox.close();
 $('#home').hidden=!!route.id || route.name!=='home';$('#catalog').hidden=!!route.id||route.name==='home';$('#product').hidden=!route.id;
 if(route.id) renderProduct(route.id); else if(route.name!=='home') {productId=null;renderCatalog();lastListing=location.hash;try{sessionStorage.setItem('tara_last_listing',lastListing);}catch{}} else {productId=null;renderFeatured();if(route.anchor)requestAnimationFrame(()=>$('#'+route.anchor).scrollIntoView());}
 if(!route.id)document.title=route.name==='home'?'Tara’s Collection — Natural stones, made personal':(labels[route.name]||'Collection')+' — Tara’s Collection';
 updateSticky();window.dispatchEvent(new Event('tara:viewchange'));
 $$('[data-mobile]').forEach(e=>{if(route.name!=='home'&&!route.id&&e.dataset.mobile===(route.q?'search':'shop'))e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');});
}
function allProducts(){return store.getProducts({}).filter(p=>p.status!=='Hidden');}
function renderFeatured() {
 const all=allProducts().filter(pricing.available);const featured=all.filter(p=>p.featured===true);const chosen=(featured.length>=4?featured:all).slice().sort((a,b)=>(Date.parse(b.createdAt)||Number(b.createdAt)||0)-(Date.parse(a.createdAt)||Number(a.createdAt)||0)).slice(0,4);
 $('#featured-grid').innerHTML=chosen.length?cards(chosen):emptyState();
}
function emptyState(){return livePending||store.catalogState==='loading'?'<p class="loading-copy">Loading the collection…</p>':'<div class="empty"><h2>The collection is taking a moment.</h2><p>Please try again, or ask us about available pieces.</p><button class="button outline" data-action="retry">Try again</button></div>';}
function filteredProducts(state=route) {
 let all=allProducts();
 if(state.q) {const q=state.q.toLowerCase();all=all.filter(p=>[p.name,p.description,categoryName(p),labels[p.category]].some(v=>String(v||'').toLowerCase().includes(q)));}
 else if(state.name==='personalized') all=all.filter(p=>p.category==='personalized'||p.isCustomBase);
 else if(state.name==='natural-stones')all=all.filter(p=>['gemstones','charms','charms_grid'].includes(p.category));
 else if(state.name==='sale')all=all.filter(p=>pricing.quote(p).active);
 else if(state.name!=='shop'&&state.name!=='home') all=all.filter(p=>p.category===state.name&&!p.isCustomBase);
 if(state.status==='available')all=all.filter(pricing.available);
 if(state.status==='sold')all=all.filter(p=>!pricing.available(p));
 if(state.status==='sale')all=all.filter(p=>pricing.quote(p).active);
 if(state.min!=='')all=all.filter(p=>pricing.quote(p).price>=Number(state.min));
 if(state.max!=='')all=all.filter(p=>pricing.quote(p).price<=Number(state.max));
 if(state.material)all=all.filter(p=>`${p.name} ${p.description}`.toLowerCase().includes(state.material.toLowerCase()));
 return all.sort((a,b)=>{if(state.sort==='low')return pricing.quote(a).price-pricing.quote(b).price;if(state.sort==='high')return pricing.quote(b).price-pricing.quote(a).price;
 const stock=Number(!pricing.available(a))-Number(!pricing.available(b));if(stock)return stock;
 if(state.q){const q=state.q.toLowerCase();const rank=p=>p.name.toLowerCase()===q?0:p.name.toLowerCase().includes(q)?1:2;const diff=rank(a)-rank(b);if(diff)return diff;}
 if(state.sort==='featured'){const diff=Number(!!b.featured)-Number(!!a.featured);if(diff)return diff;}
 return (Date.parse(b.createdAt)||Number(b.createdAt)||0)-(Date.parse(a.createdAt)||Number(a.createdAt)||0);});
}
function renderCatalog() {
 const focusedProduct = document.activeElement.closest('#catalog-grid [data-product]')?.dataset.product;
 const all=filteredProducts();$('#catalog-title').textContent=route.q?`Results for “${route.q}”`:labels[route.name]||'The collection';$('#category-crumb').textContent=route.q?'Search':labels[route.name]||'Collection';$('#catalog-subtitle').textContent=route.q?'Searching across all collections.':route.name==='personalized'?'Start with a design. Make it yours together.':'Natural stones and handcrafted pieces.';
 if(document.activeElement!==$('#search'))$('#search').value=route.q;$('#sort').value=route.sort;
 $$('.category-tabs a').forEach(a=>{if(a.hash==='#'+route.name&&!route.q)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 $('#result-count').textContent=`${all.length} ${all.length===1?'piece':'pieces'}`;
 const emptyCollection = store.catalogState === 'ready' && ['rings','necklaces'].includes(route.name) && !route.q && !allProducts().some(p => p.category === route.name);
 $('#catalog-grid').innerHTML=all.length?cards(all.slice(0,limit)):emptyCollection && !livePending ? `<div class="empty"><h2>No ${route.name} listed yet.</h2><a class="button outline" href="#shop">Browse all pieces</a></div>`:allProducts().length?'<div class="empty"><h2>No pieces found.</h2><p>Try another stone or clear your filters.</p><button class="button outline" data-action="reset-filters">Clear search & filters</button></div>':emptyState();
 focusCatalogProduct(focusedProduct);
 $('#load-more').hidden=all.length<=limit;$('#load-more').textContent=`Show more (${Math.max(0,all.length-limit)} remaining)`;
 const active=[];if(route.status!=='all')active.push(['status',{available:'Available',sold:'Sold out',sale:'On sale'}[route.status]||route.status]);if(route.min)active.push(['min','From '+money(route.min)]);if(route.max)active.push(['max','Up to '+money(route.max)]);if(route.material)active.push(['material',route.material]);
 $('#active-filters').innerHTML=active.map(([key,label])=>`<button class="chip" data-clear="${key}" aria-label="Remove filter: ${esc(label)}">${esc(label)} ×</button>`).join('');$('#filter-count').textContent=active.length?`(${active.length})`:'';
 $('#catalog-state').innerHTML=!livePending&&store.catalogState==='offline'?'<p class="notice">Showing our saved collection. Confirm current availability together. <button data-action="retry">Refresh</button></p>':'';
}
function renderProduct(id, preserve=false) {
 const p=store.getProductById(id);
 if(!p||p.status==='Hidden'){
  productObserver?.disconnect();
  document.title = (livePending ? 'Finding your piece' : 'Product unavailable') + ' — Tara’s Collection';
  $('#product').innerHTML=livePending?'<p class="loading-copy">Finding your piece…</p>':'<div class="empty"><h1 id="product-title">We couldn’t find that piece.</h1><p>It may no longer be in the collection.</p><a class="button primary" href="#shop">Browse the collection</a></div>';
  productId=null;updateSticky();return;
 }
 document.title = p.name + ' — Tara’s Collection';
 if(!preserve||productId!==id){selectedSize='';imageIndex=0;}productId=id;
 const sizes=sizeOptions(p);
 if(sizes.length===1)selectedSize=sizes[0];
 else if(!sizes.includes(selectedSize))selectedSize='';
 const images=p.images?.length?p.images:['assets/brand/icon.jpg'];imageIndex=Math.min(imageIndex,images.length-1);
 const custom=p.category==='personalized'||p.isCustomBase,q=pricing.quote(p),stock=pricing.available(p);
 const details=String(p.description||'');
 $('#product').innerHTML=`<nav class="breadcrumbs"><a data-back-to-listing href="${esc(lastListing)}">Back to collection</a><span>/</span><span>${esc(p.name)}</span></nav><div class="product-layout"><div class="gallery"><div class="gallery-main"><img id="main-product-image" alt="" width="800" height="1000"><p class="photo-unavailable" hidden>Photo unavailable</p><button class="gallery-zoom" data-action="zoom" aria-label="Enlarge ${esc(p.name)} photograph"><span>View closer</span></button></div><div class="thumbnails" aria-label="Product photographs">${images.length>1?images.map((src,i)=>`<button data-image="${i}" aria-pressed="${imageIndex===i}" aria-label="View photograph ${i+1} of ${images.length}"><img src="${esc(imageMap[src]||safe(src))}" loading="lazy" alt="" width="62" height="74"><span class="photo-unavailable" hidden>Unavailable</span></button>`).join(''):''}</div></div><div class="product-info"><div class="product-heading"><p class="eyebrow">${esc(categoryName(p).toUpperCase())}${isBracelet(p)?" · HANDCRAFTED WITH CARE":""}</p><h1 id="product-title">${esc(p.name)}</h1><div class="price">${quoteHTML(p)}</div>${soldHTML(p)}<p class="availability">${stock?'Available'+(p.stockQty!=null?` · ${Number(p.stockQty)} ${Number(p.stockQty)===1?'piece':'pieces'}`:''):'Currently sold out'}${q.active?' · Offer ends '+new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',timeZone:'Asia/Manila'}).format(q.end-1):''}</p></div><div class="product-purchase"><dl class="product-facts"><div><dt>Piece</dt><dd>${esc(categoryName(p))}</dd></div>${p.stoneSizes?.length?`<div><dt>Bead / stone size</dt><dd>${esc(p.stoneSizes.join(' · '))}</dd></div>`:isBracelet(p)?'<div><dt>Made in</dt><dd>Philippines</dd></div>':''}</dl>${sizeSelector(p,sizes)}<div class="purchase-actions" id="purchase-actions"><button class="button primary" data-action="add" ${!stock?'disabled':''}>${stock?'Add to bag · '+money(q.price):'Sold out'}</button><button class="button outline" data-action="inquire">${custom?'Personalize this piece':'Ask about this piece'} ${icon('chat')}</button></div><p class="purchase-note">${custom?'Price shown is for the pictured piece. Changes and the final custom price are confirmed together.':'Order on Messenger.'}<br>Delivery cost, payment and availability confirmed before you order.</p></div><div class="faq-list"><details><summary>About this piece</summary><p>${esc(details)}</p><p>Natural variations make each stone individual. References to energy or spiritual meaning describe traditional beliefs and personal symbolism.</p></details><details><summary>Delivery & payment</summary><p>Delivery is through J&amp;T Express. Charges and delivery times vary by destination. Check the <a class="text-link" href="https://www.jtexpress.ph/shipping-rates" target="_blank" rel="noopener">shipping rates</a> and <a class="text-link" href="https://www.jtexpress.ph/shipping-days" target="_blank" rel="noopener">delivery estimates</a>. We’ll confirm the final shipping charge and payment details on Messenger before you order.</p></details><details><summary>Damaged-item returns</summary><p>We accept returns for damaged items. Contact us on Messenger with your order details so we can help arrange the return. For resizing, please discuss your piece with us before ordering.</p></details><details><summary>Care & fit</summary><p>Handle your piece gently and store it separately. Ask us for care instructions specific to your stones, metal details, and stringing, and confirm any resizing arrangements before ordering.</p></details></div></div></div><section class="related"><h2>A few more to connect with.</h2><div class="product-grid">${cards(allProducts().filter(x=>x.id!==p.id&&x.category===p.category&&pricing.available(x)).slice(0,4))}</div></section>`;
 $('#sticky-name').textContent=p.name;$('#sticky-price').textContent=money(q.price);updateSticky();
 updateGalleryImage($('#main-product-image'),p,imageIndex);
 if(lightbox.open)zoom();
 productObserver?.disconnect();
 if('IntersectionObserver' in window){
  productObserver=new IntersectionObserver(updateSticky,{threshold:0});
  productObserver.observe($('#purchase-actions'));
 }
}
function updateSticky(){const p=store.getProductById(productId);const el=$('#purchase-actions');const rect=el?.getBoundingClientRect();const visible=!!rect&&rect.top<innerHeight-76&&rect.bottom>80;const show=!!p&&!!route.id&&!visible&&!sheet.open&&!lightbox.open;$('#mobile-purchase').hidden=!show;$('.mobile-nav').hidden=show;const needs=p&&sizeOptions(p).length;$('#sticky-add').textContent=!pricing.available(p)?'Sold out':needs&&!selectedSize?'Choose size':'Add to bag';$('#sticky-add').disabled=!pricing.available(p);}
function updateCart(){const count=store.getCartCount();$$('.bag-count').forEach(el=>{el.textContent=count;el.hidden=!count;});if(sheet.open&&sheetMode==='cart')renderCart(true);}
function openSheet(title,html,mode){const alreadyOpen=sheet.open;if(!alreadyOpen){opener=document.activeElement;history.replaceState({...history.state,scroll:scrollY},'',location.href);history.pushState({...history.state,overlay:'sheet'},'',location.href);}sheetMode=mode;$('#sheet-title').textContent=title;$('#sheet-body').innerHTML=html;sheet.setAttribute('aria-labelledby','sheet-title');if(!alreadyOpen)sheet.showModal();else $('.sheet-heading button').focus();updateSticky();}
function closeSheet(back=true){sheet.querySelectorAll('iframe').forEach(frame=>frame.remove());if(sheet.open){suppressDialogBack=true;sheet.close();if(back&&history.state?.overlay==='sheet')history.back();}sheetMode='';updateSticky();}
function cartItemDetail(item) {
 const p = store.getProductById(item.productId);
 if (!p) return item.size === 'N/A' ? '' : item.size;
 return item.size === 'N/A' ? categoryName(p) : sizeLabel(p) + ': ' + item.size;
}
function cartInvalid(item){
 const p=store.getProductById(item.productId);
 if (p && !store.acceptsCartSize(p,item.size)) return 'The fit options have changed. Remove this piece and choose it again.';
 const total=store.cart.filter(i=>i.productId===item.productId).reduce((n,i)=>n+i.quantity,0);return !pricing.available(p)?'This piece is no longer available. Remove it to continue.':p.stockQty!=null&&total>Number(p.stockQty)?`Only ${p.stockQty} available. Reduce the quantity to continue.`:'';}
function cartRows(){return store.cart.map(i=>`<div class="cart-row"><img src="${esc(imageMap[i.image]||safe(i.image))}" alt="${esc(i.name)}" width="80" height="100"><div><h3>${esc(i.name)}</h3><p>${esc(cartItemDetail(i))}</p><p class="row-price">${money(i.price*i.quantity)}</p>${cartInvalid(i)?`<p class="invalid">${esc(cartInvalid(i))}</p>`:''}<div class="quantity"><button data-qty="-1" data-cart-id="${esc(i.id)}" aria-label="Decrease quantity of ${esc(i.name)}">−</button><span aria-label="Quantity">${i.quantity}</span><button data-qty="1" data-cart-id="${esc(i.id)}" aria-label="Increase quantity of ${esc(i.name)}">+</button><button class="remove" data-remove="${esc(i.id)}" data-cart-id="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">Remove</button></div></div></div>`).join('');}
let lastBagSummary = '';
function renderCart(announce=false){
 const focused = document.activeElement;
 const body = $('#sheet-body');
 const restoreFocus = body.contains(focused);
 const previousRows = $$('.cart-row',body);
 const rowIndex = previousRows.indexOf(focused.closest('.cart-row'));
 body.innerHTML=store.cart.length?`${store.cartNotice?`<p class="notice" role="status">${esc(store.cartNotice)}</p>`:''}${cartRows()}<div class="cart-summary"><div><span>Items subtotal</span><strong>${money(store.cart.reduce((n,i)=>n+i.price*i.quantity,0))}</strong></div><p>Delivery cost and payment details are confirmed on Messenger.</p><button class="button primary" data-action="order" ${store.cart.some(cartInvalid)?'disabled':''}>Continue to Messenger</button><button class="button outline" data-action="close">Keep exploring</button></div>`:'<div class="empty"><h2>A little space for something special.</h2><p>Your bag is empty. Explore the collection to find your piece.</p><button class="button primary" data-action="browse">Explore the collection</button></div>';
 if(restoreFocus){
  const rows = $$('.cart-row',body);
  const row = rows.find(item => $('[data-cart-id]',item)?.dataset.cartId === focused.dataset.cartId)
   || rows[Math.min(rowIndex,rows.length-1)];
  const equivalent = row && $$('button',row).find(button =>
   button.dataset.qty === focused.dataset.qty
   && button.hasAttribute('data-remove') === focused.hasAttribute('data-remove'));
  const sameAction = focused.dataset.action && $$('button[data-action]',body)
   .find(button => button.dataset.action === focused.dataset.action && !button.disabled);
  (equivalent || sameAction || $('button:not(:disabled)',body))?.focus({preventScroll:true});
 }
 const count = store.getCartCount();
 const subtotal = money(store.cart.reduce((total,item)=>total+item.price*item.quantity,0));
 const summary = count ? `Bag has ${count} ${count===1?'item':'items'}. Items subtotal ${subtotal}.` : 'Your bag is empty.';
 if(announce && summary!==lastBagSummary)$('#bag-update').textContent=summary;
 if(!announce)$('#bag-update').textContent='';
 lastBagSummary=summary;
}
function openCart(){refreshPrices(false);openSheet('Your bag','', 'cart');renderCart();$('.sheet-heading button').focus();}
function add(){refreshPrices(false);const p=store.getProductById(productId);if(!p)return;const sizes=sizeOptions(p);if(sizes.length&&!sizes.includes(selectedSize)){toast('Choose your '+sizeLabel(p).toLowerCase()+' first.');$('#size-selection')?.scrollIntoView({block:'center'});$('input[name=size]')?.focus({preventScroll:true});return;}
 if(store.addToCart(p.id,sizes.length?selectedSize:'N/A',isBracelet(p)?'Adult':'N/A')){toast(`${p.name} added to your bag.`);const b=$('[data-action=add]');if(b){b.textContent='Added to your bag ✓';setTimeout(()=>{if(productId===p.id&&b.isConnected)b.textContent='Add to bag · '+money(pricing.quote(p).price);},1800);}}else toast('That quantity is not available. Please check your bag.');}
function publicProductLink(id){return `https://tarascollection.store/?item=${encodeURIComponent(id)}`;}
function orderText(){return `Hi Tara’s Collection! I’d like to order:\n\n${store.cart.map(i=>`${i.quantity} × ${i.name}\n${cartItemDetail(i)}\n${money(i.price)} each · ${money(i.price*i.quantity)} subtotal\n${publicProductLink(i.productId)}`).join('\n\n')}\n\nItems subtotal: ${money(store.cart.reduce((n,i)=>n+i.price*i.quantity,0))}\nPlease confirm availability, delivery cost, payment options, and the final total. Thank you!`;}
function showOrder(){refreshPrices(false);if(!store.cart.length){openCart();return;}if(store.cart.some(cartInvalid)){openCart();toast('Please review the unavailable items in your bag.');return;}const text=orderText();openSheet('Continue on Messenger',`<p>Review your details, then open Messenger and send them to us. If they don’t appear automatically, use “Copy order details” and paste them into your message.</p><pre class="order-summary" tabindex="0">${esc(text)}</pre><div class="stack"><button class="button outline" data-action="copy-order">Copy order details</button><a class="button primary" id="messenger-order" href="https://m.me/109568137198741?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Open Messenger ${icon('chat')}</a><button class="text-link" data-action="cart">Back to your bag</button></div><p style="margin-top:20px">Opening Messenger does not place your order. We’ll confirm your pieces, total, payment and delivery in the conversation. Your bag stays saved here.</p>`,'order');}
function help(){openSheet('Let’s find your piece.',`<p>We can help with stones, fit, custom designs, delivery and payment. Send a message and we’ll get back to you.</p><div class="stack" style="margin-top:24px"><a class="button primary" href="https://m.me/109568137198741" target="_blank" rel="noopener">Message us ${icon('chat')}</a><a class="button outline" href="tel:+639617828473">Call 0961 782 8473</a><button class="text-link" data-action="size-guide">Find your wrist size</button></div><div class="faq-list" style="margin-top:24px"><details><summary>Delivery & payment</summary><p>Delivery is through J&amp;T Express. Charges and delivery times vary by destination. Check the <a class="text-link" href="https://www.jtexpress.ph/shipping-rates" target="_blank" rel="noopener">shipping rates</a> and <a class="text-link" href="https://www.jtexpress.ph/shipping-days" target="_blank" rel="noopener">delivery estimates</a>. We’ll confirm the final shipping charge and payment details on Messenger before you order.</p></details><details><summary>Resizing & returns</summary><p>We accept returns for damaged items. Contact us on Messenger with your order details so we can help arrange the return. For resizing, please discuss your piece with us before ordering.</p></details></div>`,'help');}
function sizeGuide(){openSheet('Find your fit.',`<div class="stack"><p>1. Wrap a soft measuring tape around your wrist just below the wrist bone.</p><p>2. Keep it snug, without pulling tight. Note the measurement in centimeters.</p><p>3. Send us your measurement and whether you prefer a snug or relaxed fit. We’ll confirm the right finished size for the design.</p><p class="notice">Bead size (mm) is different from bracelet size (cm). Larger beads can affect the fit.</p><a class="button primary" href="https://m.me/109568137198741" target="_blank" rel="noopener">Ask us about my fit</a></div>`,'size');}
function fitInquiryLabel(p) {
 return isBracelet(p) ? 'Wrist measurement' : ['rings','necklaces'].includes(p.category) ? sizeLabel(p) : '';
}
function inquire(){const p=store.getProductById(productId);if(!p)return;const fit=fitInquiryLabel(p);openSheet(p.isCustomBase?'Make it personal.':'Ask about this piece.',`<p>Tell us what you have in mind for ${esc(p.name)}. We’ll confirm what’s possible and the final price.</p><form id="custom-form" style="margin-top:22px">${fit?`<label class="form-field">${fit} (optional)<input name="fit" maxlength="80" value="${esc(selectedSize)}"></label>`:''}<label class="form-field">Stones, charms or details<textarea name="notes" maxlength="800" placeholder="Tell us what you’d like to change…"></textarea></label><label class="form-field">Budget in PHP (optional)<input type="number" name="budget" min="0" inputmode="decimal" placeholder="Your preferred budget"></label><button class="button primary">Prepare Messenger message</button></form>`,'custom');}
function filters(){openSheet('Find your piece.',`<form id="filters-form" class="filter-fields"><fieldset><legend>Availability</legend>${[['all','All pieces'],['available','Available now'],['sale','On sale'],['sold','Sold out']].map(([v,l])=>`<label class="check-label"><input type="radio" name="status" value="${v}" ${route.status===v?'checked':''}>${l}</label>`).join('')}</fieldset><label class="form-field">Minimum price (₱)<input type="number" min="0" step="any" inputmode="decimal" name="min" value="${esc(route.min)}" placeholder="No minimum"></label><label class="form-field">Maximum price (₱)<input type="number" min="0" step="any" inputmode="decimal" name="max" value="${esc(route.max)}" placeholder="No maximum"></label><label class="form-field">Stone or detail<input name="material" value="${esc(route.material)}" placeholder="e.g. quartz, amber, gold" maxlength="80"></label><p id="filter-error" class="filter-error" role="alert"></p><button class="button primary" id="apply-filters">Show pieces</button><button type="button" class="button outline" style="margin-top:10px" data-action="reset-filters">Clear all filters</button></form>`,'filters');updateFilterCount();}
function updateFilterCount(){const form=$('#filters-form');if(!form)return;const next={...route,...Object.fromEntries(new FormData(form))};$('#apply-filters').textContent=`Show ${filteredProducts(next).length} pieces`;}
function updateGalleryImage(img,p,index){
 const source=p.images?.[index];
 delete img.dataset.fallbackTried;
 img.dataset.localPhoto=imageMap[source]||'';
 img.alt=`${p.name}, photograph ${index+1}`;
 img.hidden=false;
 img.parentElement.querySelector('.photo-unavailable').hidden=true;
 img.src=safe(source||'assets/brand/icon.jpg');
}
function zoom(){
 const p=store.getProductById(productId);if(!p)return;
 updateGalleryImage($('#lightbox-image'),p,imageIndex);
 const imageCount=p.images?.length||1;
 $('#lightbox-count').textContent=`${imageIndex+1} / ${imageCount}`;
 $$('.lightbox-controls button').forEach(button=>{button.disabled=imageCount<2;});
 if(!lightbox.open)lightbox.showModal();
 updateSticky();
}
function setImage(i){
 const p=store.getProductById(productId);if(!p?.images?.length)return;
 imageIndex=(i+p.images.length)%p.images.length;
 updateGalleryImage($('#main-product-image'),p,imageIndex);
 $$('[data-image]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.image)===imageIndex)));
 if(lightbox.open)zoom();
}
function refreshPrices(notify=true){const before=lastPriceSignature;lastPriceSignature=allProducts().map(p=>`${p.id}:${pricing.quote(p).price}`).join('|');store.syncCartWithLiveCatalog();if(before&&before!==lastPriceSignature){if(!$('#catalog').hidden)renderCatalog();if(!$('#home').hidden)renderFeatured();if(route.id)renderProduct(route.id,true);if(sheetMode==='order'){closeSheet();toast('An offer ended or a price changed. Review your bag before continuing.');}else if(notify)toast('Prices have been updated for the current offers.');}scheduleExpiry();}
function scheduleExpiry(){clearTimeout(expiryTimer);const now=Date.now(),ends=allProducts().map(p=>pricing.campaignEnd(p)).filter(n=>n>now);expiryTimer=setTimeout(()=>refreshPrices(),Math.min(ends.length?Math.min(...ends)-now+20:60000,60000));}
async function refreshCatalog(){const version=++requestVersion;lastLiveFetch=Date.now();livePending=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try {
 const normalized=await window.TaraCatalog.load(fetch,controller.signal);if(version!==requestVersion)return;
 store.data=store.data||{storeInfo:store.getStoreInfo()};store.data.products=normalized;store.catalogState='ready';livePending=false;store.syncCartWithLiveCatalog();store.saveToStorage();
 }catch(e){if(version===requestVersion){livePending=false;store.catalogState='offline';store.notifyObservers();}}finally{clearTimeout(timer);}}
function storeChanged(){const signature=JSON.stringify(store.data?.products||[]);if(signature!==lastProductsSignature){lastProductsSignature=signature;if(route.id)renderProduct(route.id,true);else if(route.name!=='home')renderCatalog();else renderFeatured();refreshPrices(false);}else if(route.id&&!productId)renderProduct(route.id,true);else if(!$('#catalog').hidden)renderCatalog();updateCart();}
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('Copied. Paste your details in Messenger.');}catch{toast('Copy was unavailable. Select and copy the order details shown above.');const pre=$('.order-summary');if(pre){const selection=getSelection(),range=document.createRange();range.selectNodeContents(pre);selection.removeAllRanges();selection.addRange(range);pre.focus();}}}
function actions(action){switch(action){case 'help':help();break;case 'cart':openCart();break;case 'close':closeSheet();break;case 'search':navigate('#shop');$('#search').focus();break;case 'browse':navigate('#shop');break;case 'filters':filters();break;case 'reset-filters':navigate('#'+(route.name==='home'?'shop':route.name));break;case 'add':add();break;case 'order':showOrder();break;case 'copy-order':refreshPrices(false);if(sheetMode==='order')copyText(orderText());break;case 'size-guide':sizeGuide();break;case 'inquire':inquire();break;case 'retry':refreshCatalog();toast('Refreshing the collection…');break;case 'zoom':zoom();break;case 'close-image':lightbox.close();updateSticky();break;case 'image-prev':setImage(imageIndex-1);break;case 'image-next':setImage(imageIndex+1);break;case 'care':openSheet('Care for your piece.', '<p>Store your piece separately and handle it gently. Materials vary, so ask us for cleaning, water exposure, and storage advice for your particular stones, metal details, and stringing.</p><div class="stack" style="margin-top:20px"><a class="button primary" href="https://m.me/109568137198741" target="_blank" rel="noopener">Ask about care</a></div>','care');break;case 'privacy':openSheet('Your information.', '<p>This storefront saves your shopping bag and a catalog snapshot in this browser. It does not take payment or create a customer account.</p><p style="margin-top:15px">Product images and catalog data are served through Supabase. Fonts load from Google Fonts. When you choose Messenger, Facebook processes the information you send under its own policies. Share delivery and payment details directly with us there.</p><p style="margin-top:15px">To remove this site’s saved bag and catalog from your device, clear its site data in your browser settings. Contact us with questions about information shared during ordering.</p>','privacy');}}
document.addEventListener('click',e=>{const target=e.target.closest('button,a');if(!target)return;
 if(target.tagName==='A'&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0))return;
 if(target.id==='messenger-order'){const before=orderText();refreshPrices(false);if(sheetMode!=='order'||store.cart.some(cartInvalid)||before!==orderText()){e.preventDefault();openCart();toast('Your bag changed. Please review it before continuing.');}return;}
 if(target.classList.contains('skip-link')){e.preventDefault();$('#main').focus();$('#main').scrollIntoView();return;}
 if(target.dataset.action){e.preventDefault();actions(target.dataset.action);return;}
 if(target.hasAttribute('data-back-to-listing')&&history.state?.listingBack){e.preventDefault();history.back();return;}
 if(target.dataset.product){e.preventDefault();navigate('?item='+encodeURIComponent(target.dataset.product),{focusProduct:target.dataset.product});return;}
 if(target.dataset.image!=null){setImage(Number(target.dataset.image));return;}
 if(target.dataset.qty){const id=target.dataset.cartId,delta=Number(target.dataset.qty);if(store.updateCartQuantity(id,delta)===false)toast('No more of this piece is currently available.');return;}
 if(target.dataset.remove){store.removeFromCart(target.dataset.remove);return;}
 if(target.dataset.clear){const next={...route,[target.dataset.clear]:target.dataset.clear==='status'?'all':''};navigate(routeURL(next),{scroll:false});return;}
 if(target.tagName==='A'&&!target.target){const url=new URL(target.href,location.href);if(url.origin===location.origin&&(url.pathname===location.pathname||url.pathname===location.pathname.replace(/index\.html$/,''))&&!url.pathname.endsWith('manage.html')){e.preventDefault();navigate(target.getAttribute('href').startsWith('#')?url.pathname+url.hash:url.pathname+url.search+url.hash);}}
});
document.addEventListener('change',e=>{if(e.target.name==='size'){selectedSize=e.target.value;updateSticky();}if(e.target.id==='sort')navigate(routeURL({...route,sort:e.target.value}),{scroll:false});});
document.addEventListener('input',e=>{if(e.target.closest('#filters-form'))updateFilterCount();});
document.addEventListener('submit',e=>{if(e.target.id==='search-form'){e.preventDefault();const q=$('#search').value.trim();navigate(routeURL({...route,name:'shop',q}),{scroll:false});}
 if(e.target.id==='filters-form'){e.preventDefault();const next={...route,...Object.fromEntries(new FormData(e.target))};if(next.min&&next.max&&Number(next.min)>Number(next.max)){$('#filter-error').textContent='Maximum price must be greater than or equal to minimum price.';return;}navigate(routeURL(next),{scroll:false});}
 if(e.target.id==='custom-form'){e.preventDefault();const p=store.getProductById(productId),d=Object.fromEntries(new FormData(e.target));const text=`Hi Tara’s Collection! I’m interested in ${p.name}.\n${publicProductLink(p.id)}\n${d.fit?fitInquiryLabel(p)+': '+d.fit+'\n':''}${d.notes?'Preferences: '+d.notes+'\n':''}${d.budget?'Budget: '+money(d.budget)+'\n':''}Please confirm the design options, final price, and delivery. Thank you!`;openSheet('Your message',`<pre class="order-summary" tabindex="0">${esc(text)}</pre><div class="stack"><button class="button outline" id="copy-custom">Copy message</button><a class="button primary" href="https://m.me/109568137198741?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Open Messenger ${icon('chat')}</a></div><p style="margin-top:20px">Paste your message if needed, then send it to us to discuss your piece.</p>`,'custom-ready');$('#copy-custom').onclick=()=>copyText(text);}
});
$('#load-more').onclick=()=>{limit+=pageSize;renderCatalog();};$('#sticky-add').onclick=add;
sheet.addEventListener('close',()=>{if(sheet.open)return;sheet.querySelectorAll('iframe').forEach(frame=>frame.remove());sheetMode='';if(!suppressDialogBack&&history.state?.overlay==='sheet')history.back();suppressDialogBack=false;opener?.isConnected&&opener.focus({preventScroll:true});updateSticky();});
sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top)closeSheet();}});
lightbox.addEventListener('close',updateSticky);lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')setImage(imageIndex-1);if(e.key==='ArrowRight')setImage(imageIndex+1);});
window.addEventListener('popstate',()=>{
 if(sheet.open&&JSON.stringify(parseRoute())===JSON.stringify(route)){closeSheet(false);return;}
 renderRoute(true);
 if(!route.anchor)window.scrollTo({top:history.state?.scroll||0,behavior:'instant'});
 focusCatalogProduct(history.state?.listing?.focusProduct);
});
window.addEventListener('storeUpdated',storeChanged);window.addEventListener('cartUpdated',updateCart);
window.addEventListener('focus',()=>{refreshPrices();if(Date.now()-lastLiveFetch>60000)refreshCatalog();});document.addEventListener('visibilitychange',()=>{window.dispatchEvent(new Event('tara:viewchange'));if(!document.hidden)refreshPrices();});
document.addEventListener('error',e=>{const img=e.target;if(img.dataset?.videoThumbnail&&!img.dataset.fallbackUsed){img.dataset.fallbackUsed='true';img.src=`https://i.ytimg.com/vi/${img.dataset.videoThumbnail}/hqdefault.jpg`;}},true);
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.closest('.product-photo')){const text=document.createElement('span');text.className='image-fallback';text.textContent='Photo coming soon';e.target.replaceWith(text);}},true);
document.addEventListener('error',event=>{
 const img=event.target;
 if(img.tagName!=='IMG'||!img.matches('#main-product-image,#lightbox-image,.thumbnails img'))return;
 if(img.dataset.localPhoto&&!img.dataset.fallbackTried){
  img.dataset.fallbackTried='true';
  img.src=img.dataset.localPhoto;
  return;
 }
 img.hidden=true;
 img.parentElement.querySelector('.photo-unavailable').hidden=false;
},true);
$('#year').textContent=new Date().getFullYear();
fetch('data/image-map.json').then(r=>r.json()).then(map=>{imageMap=map;if(route.id)renderProduct(route.id,true);else if(route.name==='home')renderFeatured();else renderCatalog();}).catch(()=>{});
try{lastListing=sessionStorage.getItem('tara_last_listing')||'#shop';}catch{}
renderRoute(true);
// The store's baseline init is asynchronous; live fetch begins after its baseline is set.
function deferSection(selector,callback){const element=$(selector);if(!element)return;if(!('IntersectionObserver' in window)){callback();return;}const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();callback();}},{rootMargin:'400px'});observer.observe(element);}
const waitForBaseline=setInterval(()=>{if(store.data){clearInterval(waitForBaseline);refreshCatalog();deferSection('#customer-proofs',refreshProofs);deferSection('#leslie-videos',renderVideos);}},50);
})();
