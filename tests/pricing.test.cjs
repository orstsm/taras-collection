const test = require('node:test');
const assert = require('node:assert/strict');
const { quote, campaignEnd, available } = require('../js/pricing.js');
const august = { price:1600, salePercentage:15, saleUntil:'2026-08-31', status:'Available', stockQty:1 };
test('August discount applies until the Philippine month boundary',()=>{
 assert.equal(quote(august,Date.parse('2026-08-31T23:59:59.999+08:00')).price,1360);
 assert.equal(quote(august,Date.parse('2026-09-01T00:00:00+08:00')).price,1600);
 assert.equal(quote(august,Date.parse('2026-09-08T12:00:00+08:00')).active,false);
});
test('Month end is consistent for labels dated within August',()=>assert.equal(campaignEnd({...august,saleUntil:'2026-08-30'}),Date.parse('2026-09-01T00:00:00+08:00')));
test('Same instant yields same price regardless of visitor timezone',()=>assert.equal(quote(august,Date.parse('2026-08-31T16:00:00Z')).price,quote(august,Date.parse('2026-08-31T12:00:00-04:00')).price));
test('December rollover and leap-year February',()=>{
 assert.equal(campaignEnd({...august,saleUntil:'2026-12-31'}),Date.parse('2027-01-01T00:00:00+08:00'));
 assert.equal(campaignEnd({...august,saleUntil:'2028-02-29'}),Date.parse('2028-03-01T00:00:00+08:00'));
 assert.equal(campaignEnd({...august,saleUntil:'2027-02-28'}),Date.parse('2027-03-01T00:00:00+08:00'));
});
test('Missing or invalid campaign dates fail closed',()=>{for(const date of ['',null,'August','2026-13-31'])assert.equal(quote({...august,saleUntil:date},0).active,false);});
test('Sold out and hidden products have no active sale',()=>{for(const status of ['Hidden','Sold Out'])assert.equal(quote({...august,status},Date.parse('2026-08-15')).active,false);});
test('Discount arithmetic preserves centavos',()=>assert.equal(quote({...august,price:950},Date.parse('2026-08-15')).price,807.5));
test('Zero inventory is unavailable',()=>assert.equal(available({...august,stockQty:0}),false));
test('Future monthly campaign does not start early',()=>assert.equal(quote({...august,saleUntil:'2026-10-31'},Date.parse('2026-09-08')).active,false));
