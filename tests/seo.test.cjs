const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Initial HTML exposes one H1, canonical, description and readable organization schema',()=>{
 const html=read('index.html');assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.match(html,/rel="canonical" href="https:\/\/tarascollection.store\/"/);
 const description=html.match(/name="description" content="([^"]+)"/)[1];assert.ok(description.length>=140&&description.length<=160);
 const schema=JSON.parse(html.match(/id="page-schema">([\s\S]*?)<\/script>/)[1]);assert.equal(schema['@graph'][0]['@type'],'Organization');
});
test('Every snapshot public product has a sitemap URL; hidden products are excluded',()=>{
 const sitemap=read('sitemap.xml');for(const p of JSON.parse(read('data/products.json')).products){const url='https://tarascollection.store/?item='+encodeURIComponent(p.id);assert.equal(sitemap.includes('<loc>'+url+'</loc>'),p.status!=='Hidden');}
 assert.match(read('robots.txt'),/Sitemap: https:\/\/tarascollection.store\/sitemap.xml/);
});
test('Optimized image map retains all original source keys and points at real assets',()=>{
 for(const [original,local]of Object.entries(JSON.parse(read('data/image-map.json')))){assert.match(original,/^https:/);assert.ok(fs.existsSync(path.join(root,local)));assert.match(local,/\.webp$/);}
});
test('Storefront security policy preserves Supabase access without executable inline scripts',()=>{
 const html=read('index.html'),policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];assert.match(policy,/script-src 'self';/);assert.match(policy,/connect-src 'self' https:\/\/asltoyrmipekmbsuhfvo.supabase.co/);assert.doesNotMatch(read('js/hero-crystals.js'),/three|WebGLRenderer|requestAnimationFrame/);
 for(const page of ['manage.html','draft.html','design-preview.html'])assert.match(read(page),/name="robots" content="noindex/);
});
