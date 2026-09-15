const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(path.join(root,'data/products.json'),'utf8'));
const origin='https://tarascollection.store/';
const urls=[origin,...data.products.filter(p=>p.status!=='Hidden').map(p=>origin+'?item='+encodeURIComponent(p.id))];
const xml=urls.map(url=>`  <url><loc>${url.replace(/&/g,'&amp;')}</loc></url>`).join('\n');
fs.writeFileSync(path.join(root,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`);
fs.writeFileSync(path.join(root,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${origin}sitemap.xml\n`);
console.log(`Generated sitemap with ${urls.length} URLs from the catalog snapshot.`);
