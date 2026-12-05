/* One current-page heading and canonical metadata, without indexing UI states. */
(() => {
 const origin='https://tarascollection.store',description='Shop natural stone bracelets, crystals and charms from Tara’s Collection. Find your piece or personalize a bracelet, with friendly ordering via Messenger.';
 function heading(id,tag){const old=document.getElementById(id);if(!old||old.tagName.toLowerCase()===tag)return;const next=document.createElement(tag);for(const a of old.attributes)next.setAttribute(a.name,a.value);next.append(...old.childNodes);old.replaceWith(next);}
 function update(){
  const params=new URLSearchParams(location.search),id=params.get('item'),home=!document.getElementById('home').hidden,catalog=!document.getElementById('catalog').hidden;
  heading('hero-title',home?'h1':'h2');heading('catalog-title',catalog?'h1':'h2');heading('product-title',document.getElementById('product').hidden?'h2':'h1');
  const canonical=origin+'/' +(id?'?item='+encodeURIComponent(id):'');document.getElementById('canonical').href=canonical;
  const p=id?window.TaraStore?.getProductById(id):null;
  document.querySelector('meta[name=description]').content=p?`${p.name} from Tara’s Collection. View photos, price and availability, then discuss your order or customization on Messenger.`:description;
  document.querySelector('meta[property="og:url"]').content=canonical;
  document.querySelector('meta[property="og:title"]').content=document.title;
  let robots=document.querySelector('meta[name=robots]');if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.append(robots);}robots.content=(location.hash.includes('?')||(id&&(!p||p.status==='Hidden')))?'noindex,follow':'index,follow';
  let schema=document.getElementById('page-schema');if(!schema){schema=document.createElement('script');schema.type='application/ld+json';schema.id='page-schema';document.head.append(schema);}
  const organization={'@type':'Organization','@id':origin+'/#organization',name:'Tara’s Collection',url:origin+'/',logo:origin+'/assets/brand/logo.jpg',sameAs:['https://www.facebook.com/TarasOnline','https://www.youtube.com/@TARA-LNM']};
  const graph=[organization,{'@type':'WebSite','@id':origin+'/#website',name:'Tara’s Collection',url:origin+'/',publisher:{'@id':origin+'/#organization'}}];
  if(p&&p.status!=='Hidden'){const quote=window.TaraPricing.quote(p);graph.push({'@type':'Product',name:p.name,image:p.images||[],description:String(p.description||p.name),sku:p.id,url:canonical,brand:{'@type':'Brand',name:'Tara’s Collection'},offers:{'@type':'Offer',url:canonical,priceCurrency:'PHP',price:quote.price.toFixed(2),availability:window.TaraPricing.available(p)?'https://schema.org/InStock':'https://schema.org/OutOfStock',seller:{'@id':origin+'/#organization'}}});}
  schema.textContent=JSON.stringify({'@context':'https://schema.org','@graph':graph});
 }
 window.addEventListener('tara:viewchange',update);window.addEventListener('storeUpdated',update);update();
})();
