/* Read-only adapter for the existing Supabase catalog. Storage URLs stay intact. */
(function(root){
'use strict';
const base='https://asltoyrmipekmbsuhfvo.supabase.co';
const publicKey='sb_publishable_mn_d7xVx13Jy165OUTSH3g_YcUtaDEr';
function array(value){if(Array.isArray(value))return value;if(typeof value==='string'){try{const parsed=JSON.parse(value);if(Array.isArray(parsed))return parsed;}catch{}return value?[value]:[];}return [];}
function normalize(p){return {...p,images:array(p.images),sizes:array(p.sizes),isCustomBase:p.is_custom_base??p.isCustomBase,stockQty:p.stock_qty??p.stockQty,soldCount:p.sold_count??p.soldCount,stoneSizes:array(p.stone_sizes??p.stoneSizes),createdAt:p.created_at??p.createdAt,salePercentage:p.sale_percentage??p.salePercentage,saleUntil:p.sale_until??p.saleUntil};}
async function load(fetcher=fetch,signal,table="products"){
 const rows=[];let offset=0;const size=500;
 for(;;){
  const response=await fetcher(`${base}/rest/v1/${table}?select=*&order=id.asc&limit=${size}&offset=${offset}`,{headers:{apikey:publicKey,Prefer:'count=exact'},signal});
  if(!response.ok)throw new Error('The catalog could not be reached.');
  const page=await response.json();if(!Array.isArray(page))throw new Error('Unexpected catalog response.');
  rows.push(...page);offset+=page.length;
  const range=response.headers?.get('content-range');const total=range&&/\/(\d+)$/.exec(range);
  if(page.length===0 || (total?offset>=Number(total[1]):page.length<size))break;
 }
 return table==="products"?rows.map(normalize):rows;
}
const api={load,normalize,loadProofs:(fetcher=fetch,signal)=>load(fetcher,signal,"proofs")};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.TaraCatalog=api;
})(typeof window!=='undefined'?window:globalThis);
