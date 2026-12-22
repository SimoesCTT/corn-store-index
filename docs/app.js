"use strict";
let products = [];
const money = p => (p.currency === "SGD" ? "S$" : "US$") + p.price.toFixed(2);
function render() {
  const q = document.getElementById("search").value.toLowerCase();
  const sort = document.getElementById("sort").value;
  let list = products.filter(p => p.name.toLowerCase().includes(q));
  if (sort === "low") list.sort((a,b)=>a.price-b.price);
  else if (sort === "high") list.sort((a,b)=>b.price-a.price);
  else list.sort((a,b)=>a.name.localeCompare(b.name));
  document.getElementById("apps").innerHTML = list.map(p => `
   <article class="card">
    <h3>${p.name}</h3>
    <div class="price">${money(p)} <small>one-time · Stripe</small></div>
    <div class="row">
     <a class="buy" href="${p.stripe}" data-track="buy_click" data-sku="${p.sku}">Buy</a>
     <a class="dl" href="${p.download}" data-track="download_click" data-sku="${p.sku}">Download</a>
    </div>
   </article>`).join("") || "<p>No apps match.</p>";
  // re-bind tracking for freshly rendered cards
  document.querySelectorAll("#apps [data-track]").forEach(el =>
    el.addEventListener("click", () =>
      CornAnalytics.track(el.dataset.track, {sku: el.dataset.sku, href: el.href})));
}
fetch("products.json").then(r => r.json()).then(data => {
  products = data;
  document.getElementById("stats").innerHTML =
    `<span><b>${data.length}</b>priced apps</span>
     <span><b>${money(data.reduce((a,b)=>a.price<b.price?a:b))}</b>from</span>
     <span><b>0%</b>middleman cut</span>`;
  document.getElementById("interest").innerHTML =
    `<option value="">Anything new</option>` +
    data.map(p=>`<option value="${p.sku}">${p.name}</option>`).join("");
  render();
});
document.getElementById("search").addEventListener("input", render);
document.getElementById("sort").addEventListener("change", render);
document.getElementById("lead-form").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target);
  CornAnalytics.saveLead({name: f.get("name"), email: f.get("email"),
    interest: f.get("interest"), consent: !!f.get("consent")});
  document.getElementById("lead-msg").textContent =
    "You're on the list. First alert lands when the next app ships.";
  e.target.reset();
});
