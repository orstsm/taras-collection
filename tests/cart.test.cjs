const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const pricing=require('../js/pricing');
function setup(){const saved=new Map();const context={window:{TaraPricing:pricing,dispatchEvent(){},addEventListener(){}},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},console,CustomEvent:class{},setTimeout(){},Date,JSON};vm.runInNewContext(fs.readFileSync(require.resolve('../js/store.js'),'utf8'),context);return context.window.TaraStore;}
const expired={id:'serene',name:'Serene',price:1600,salePercentage:15,saleUntil:'2026-08-31',status:'Available',stockQty:1,images:[]};
test('Existing August cart reprices to full price with a visible notice',()=>{const store=setup();store.data={products:[expired]};store.cart=[{id:'c',productId:'serene',price:1360,quantity:1,salePercentage:15}];store.syncCartWithLiveCatalog();assert.equal(store.cart[0].price,1600);assert.equal(store.cart[0].salePercentage,0);assert.match(store.cartNotice,/updated/);assert.equal(store.getCartTotal(),1600);});
test('New additions use full price after expiry',()=>{const store=setup();store.data={products:[expired]};assert.equal(store.addToCart('serene','16cm'),true);assert.equal(store.cart[0].price,1600);});
test('One-item stock cannot be oversold across sizes',()=>{const store=setup();store.data={products:[expired]};assert.equal(store.addToCart('serene','16cm'),true);assert.equal(store.addToCart('serene','17cm'),false);assert.equal(store.updateCartQuantity(store.cart[0].id,1),false);assert.equal(store.getCartCount(),1);});
test('Sold out, hidden, and zero quantity cannot enter the bag',()=>{for(const item of [{...expired,status:'Hidden'},{...expired,status:'Sold Out'},{...expired,stockQty:0}]){const store=setup();store.data={products:[item]};assert.equal(store.addToCart('serene'),false);}});
test('Reducing the final unit removes the cart row',()=>{const store=setup();store.data={products:[expired]};store.addToCart('serene');store.updateCartQuantity(store.cart[0].id,-1);assert.equal(store.getCartCount(),0);});

test('Rings retain distinct sizes and share available inventory', () => {
  const store = setup();
  const ring = {...expired, id: 'jade-ring', category: 'rings', sizes: ['US 6', 'US 7'], stockQty: 2};
  store.data = {products: [ring]};
  assert.equal(store.addToCart(ring.id), false);
  assert.equal(store.addToCart(ring.id, '16cm'), false);
  assert.equal(store.addToCart(ring.id, 'US 6'), true);
  assert.equal(store.addToCart(ring.id, 'US 7'), true);
  assert.deepEqual(Array.from(store.cart, line => line.size), ['US 6', 'US 7']);
  assert.equal(store.addToCart(ring.id, 'US 7'), false);
});

test('A necklace without length choices can be ordered until its options change', () => {
  const store = setup();
  const necklace = {...expired, id: 'jade-pendant', category: 'necklaces', sizes: []};
  store.data = {products: [necklace]};
  assert.equal(store.addToCart(necklace.id), true);
  assert.equal(store.cart[0].size, 'N/A');
  necklace.sizes = ['45 cm'];
  assert.equal(store.acceptsCartSize(necklace, store.cart[0].size), false);
  assert.equal(store.acceptsCartSize(necklace, '45 cm'), true);
});
