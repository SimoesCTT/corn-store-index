const assert = require("assert");
const A = require("../docs/analytics.js");
const fs = require("fs");

// UTM capture
assert.deepStrictEqual(A.utm("?utm_source=x&utm_campaign=launch&junk=1"),
  {utm_source:"x", utm_campaign:"launch"});
// visitor id stable
const store = {d:{}, getItem(k){return this.d[k]||null},
               setItem(k,v){this.d[k]=v}};
const v1 = A.visitorId(store); assert.strictEqual(v1, A.visitorId(store));
// event shape + log cap
const ctx = {visitor:v1, session:"s1", page:"/", referrer:"r", utm:{utm_source:"x"}};
for (let i=0;i<5;i++)
  A.appendLog(store, A.LOG_KEY, A.makeEvent("download_click",{sku:"vega-calc"},ctx), 3);
const log = JSON.parse(store.d[A.LOG_KEY]);
assert.strictEqual(log.length, 3);
assert.strictEqual(log[0].sku, "vega-calc");
// summary
const s = A.summarise([log[0],
  A.makeEvent("buy_click",{sku:"vega-calc"},ctx),
  A.makeEvent("lead_submit",{sku:""},ctx)]);
assert.strictEqual(s.downloads,1); assert.strictEqual(s.buys,1);
assert.strictEqual(s.leads,1); assert.strictEqual(s.visitorCount,1);
assert.strictEqual(s.byProduct["vega-calc"],2);
// csv
assert.ok(A.toCsv(log).startsWith("ts,type,visitor"));
// catalogue: every product priced with a Stripe link
const products = JSON.parse(fs.readFileSync(__dirname+"/../docs/products.json"));
assert.ok(products.length >= 20, products.length);
products.forEach(p=>{
  assert.ok(p.price > 0, p.sku);
  assert.ok(p.stripe.startsWith("https://buy.stripe.com/"), p.sku);
});
console.log("ALL TESTS PASS", products.length, "products");
