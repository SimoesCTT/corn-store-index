"use strict";
let products = [], catalog = [], catalogShown = 60, catalogTag = "all";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = p => (p.currency === "SGD" ? "S$" : "US$") + p.price.toFixed(2);
const mb = b => b ? (b/1048576).toFixed(1) + " MB" : "";

function bindTracking(root) {
  root.querySelectorAll("[data-track]").forEach(el =>
    el.addEventListener("click", () =>
      window.CornAnalytics && CornAnalytics.track(el.dataset.track,
        {sku: el.dataset.sku, href: el.href})));
}

function renderProducts() {
  const q = $("search").value.toLowerCase(), sort = $("sort").value;
  let list = products.filter(p =>
    (p.name+" "+(p.description||"")).toLowerCase().includes(q));
  if (sort === "low") list.sort((a,b)=>a.price-b.price);
  else if (sort === "high") list.sort((a,b)=>b.price-a.price);
  else list.sort((a,b)=>a.name.localeCompare(b.name));
  $("apps").innerHTML = list.map(p => `
   <article class="card">
    <h3>${esc(p.name)}</h3>
    <p class="desc">${esc(p.description || "")}</p>
    <div class="price">${money(p)} <small>one-time · Stripe</small></div>
    <div class="row">
     <a class="buy" href="${esc(p.stripe)}" data-track="buy_click" data-sku="${esc(p.sku)}">Buy</a>
     <a class="dl" href="${esc(p.download)}" data-track="download_click" data-sku="${esc(p.sku)}">Download</a>
    </div>
   </article>`).join("") || "<p>No priced apps match.</p>";
  bindTracking($("apps"));
}

function catalogFiltered() {
  const q = $("cat-search").value.trim().toLowerCase();
  const sort = $("cat-sort").value;
  let list = catalog.filter(a =>
    (catalogTag === "all" || (a.topics||[]).some(t=>t.toLowerCase()===catalogTag)) &&
    (!q || [a.label,a.package,a.description,a.repo,(a.topics||[]).join(" ")]
      .join(" ").toLowerCase().includes(q)));
  if (sort === "name") list.sort((a,b)=>(a.label||"").localeCompare(b.label||""));
  else if (sort === "stars") list.sort((a,b)=>(b.stars||0)-(a.stars||0));
  else list.sort((a,b)=>(b.published_at||"").localeCompare(a.published_at||""));
  return list;
}

function renderCatalog() {
  const list = catalogFiltered();
  $("cat-count").textContent =
    `Showing ${Math.min(catalogShown,list.length)} of ${list.length} scraped apps` +
    (catalogTag!=="all" ? ` tagged ${catalogTag}` : "");
  $("catalog").innerHTML = list.slice(0, catalogShown).map(a => `
   <article class="card cat-card">
    <div class="cat-head">
     ${a.icon_url ? `<img class="cat-icon" src="${esc(a.icon_url)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
     <div><h3>${esc(a.label || a.package)}</h3>
     <p class="pkg">${esc(a.repo || a.package)}</p></div>
    </div>
    <p class="desc">${esc(a.description || ((a.label||a.package)+" — FOSS Android app from "+(a.repo||"GitHub")+", free direct download."))}</p>
    <p class="meta">${[a.versionName&&"v"+a.versionName, mb(a.apk_size),
      a.stars&&"★ "+a.stars, a.license].filter(Boolean).map(esc).join(" · ")}</p>
    <div class="row">
     <a class="dl" href="${esc(a.apk_url)}" data-track="download_click" data-sku="${esc(a.package)}">Download APK</a>
     <a class="src" href="${esc(a.release_url || ("https://github.com/"+a.repo))}" data-track="cta_click" data-sku="${esc(a.package)}">Source</a>
    </div>
   </article>`).join("") || "<p>No catalog apps match.</p>";
  $("cat-more").style.display = list.length > catalogShown ? "" : "none";
  bindTracking($("catalog"));
}

function renderChips() {
  const counts = {};
  catalog.forEach(a => (a.topics||[]).forEach(t => {
    const k = t.toLowerCase();
    if (k.length>=3 && k.length<=24) counts[k]=(counts[k]||0)+1;
  }));
  const top = Object.entries(counts).filter(([,n])=>n>=4)
    .sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k])=>k);
  $("chips").innerHTML = ["all",...top].map(t =>
    `<button class="chip${t===catalogTag?" active":""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
  $("chips").querySelectorAll(".chip").forEach(el =>
    el.addEventListener("click", () => {
      catalogTag = el.dataset.tag; catalogShown = 60;
      renderChips(); renderCatalog();
    }));
}

function renderStats(catalogMeta) {
  const cheapest = products.length ?
    money(products.reduce((a,b)=>a.price<b.price?a:b)) : "—";
  $("stats").innerHTML =
    `<span><b>${catalog.length}</b>apps in catalog</span>
     <span><b>${products.length}</b>priced SimoesCTT apps</span>
     <span><b>${cheapest}</b>from</span>
     <span><b>0%</b>middleman cut</span>` +
    (catalogMeta ? `<span><b>${esc(String(catalogMeta).slice(0,10))}</b>catalog updated</span>` : "");
}

Promise.allSettled([
  fetch("products.json").then(r=>r.json()),
  fetch("index.json",{cache:"no-cache"}).then(r=>r.json())
]).then(([p, c]) => {
  if (p.status === "fulfilled") products = p.value;
  let generated = "";
  if (c.status === "fulfilled") {
    catalog = c.value.apps || [];
    generated = c.value.generated_at || "";
  } else {
    $("cat-count").textContent = "Catalog index could not be loaded.";
  }
  renderStats(generated);
  $("interest").innerHTML = `<option value="">Anything new</option>` +
    products.map(x=>`<option value="${esc(x.sku)}">${esc(x.name)}</option>`).join("");
  renderProducts(); renderChips(); renderCatalog();
});

$("search").addEventListener("input", renderProducts);
$("sort").addEventListener("change", renderProducts);
$("cat-search").addEventListener("input", () => { catalogShown=60; renderCatalog(); });
$("cat-sort").addEventListener("change", () => { catalogShown=60; renderCatalog(); });
$("cat-more").addEventListener("click", () => { catalogShown += 60; renderCatalog(); });
$("lead-form").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target);
  CornAnalytics.saveLead({name: f.get("name"), email: f.get("email"),
    interest: f.get("interest"), consent: !!f.get("consent")});
  $("lead-msg").textContent =
    "You're on the list. First alert lands when the next app ships.";
  e.target.reset();
});
