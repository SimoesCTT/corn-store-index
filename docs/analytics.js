// Corn Store analytics: visitor/session IDs, UTM + referrer capture,
// page/product/download/buy/lead events. Events go to a configurable
// endpoint (window.CORN_ANALYTICS_ENDPOINT) via sendBeacon, and are always
// kept in a local log the dashboard page can read/export. No third-party
// trackers, no fingerprinting beyond a random first-party ID.
(function (global) {
  "use strict";
  var LOG_KEY = "cornstore.events.v1";
  var VISITOR_KEY = "cornstore.visitor.v1";
  var LEAD_KEY = "cornstore.leads.v1";

  function uid() {
    return "cs-" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2, 10);
  }
  function visitorId(storage) {
    var v = storage.getItem(VISITOR_KEY);
    if (!v) { v = uid(); storage.setItem(VISITOR_KEY, v); }
    return v;
  }
  function utm(search) {
    var p = new URLSearchParams(search || ""), out = {};
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content"]
      .forEach(function (k) { if (p.get(k)) out[k] = p.get(k); });
    return out;
  }
  function makeEvent(type, data, ctx) {
    return Object.assign({
      id: uid(), type: type, ts: new Date().toISOString(),
      visitor: ctx.visitor, session: ctx.session,
      page: ctx.page, referrer: ctx.referrer || "",
      utm: ctx.utm || {}
    }, data || {});
  }
  function appendLog(storage, key, item, cap) {
    var log = [];
    try { log = JSON.parse(storage.getItem(key) || "[]"); } catch (e) {}
    log.push(item);
    if (log.length > (cap || 1000)) log = log.slice(-(cap || 1000));
    storage.setItem(key, JSON.stringify(log));
    return log;
  }
  function summarise(events) {
    var s = { total: events.length, visitors: {}, byType: {},
              byProduct: {}, downloads: 0, buys: 0, leads: 0 };
    events.forEach(function (e) {
      s.visitors[e.visitor] = 1;
      s.byType[e.type] = (s.byType[e.type] || 0) + 1;
      if (e.sku) s.byProduct[e.sku] = (s.byProduct[e.sku] || 0) + 1;
      if (e.type === "download_click") s.downloads++;
      if (e.type === "buy_click") s.buys++;
      if (e.type === "lead_submit") s.leads++;
    });
    s.visitorCount = Object.keys(s.visitors).length;
    delete s.visitors;
    return s;
  }
  function toCsv(events) {
    var head = "ts,type,visitor,session,page,sku,referrer,utm_source,utm_campaign";
    var rows = events.map(function (e) {
      return [e.ts, e.type, e.visitor, e.session, e.page, e.sku || "",
              e.referrer || "", (e.utm || {}).utm_source || "",
              (e.utm || {}).utm_campaign || ""]
        .map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; })
        .join(",");
    });
    return head + "\n" + rows.join("\n");
  }

  var api = { uid: uid, visitorId: visitorId, utm: utm,
              makeEvent: makeEvent, appendLog: appendLog,
              summarise: summarise, toCsv: toCsv,
              LOG_KEY: LOG_KEY, LEAD_KEY: LEAD_KEY };
  if (typeof module !== "undefined") { module.exports = api; }
  global.CornAnalytics = api;
  if (typeof document === "undefined") return;

  var ctx = {
    visitor: visitorId(localStorage),
    session: sessionStorage.getItem("cornstore.session") || uid(),
    page: location.pathname, referrer: document.referrer,
    utm: utm(location.search)
  };
  sessionStorage.setItem("cornstore.session", ctx.session);
  api.ctx = ctx;
  api.track = function (type, data) {
    var e = makeEvent(type, data, ctx);
    appendLog(localStorage, LOG_KEY, e);
    var ep = global.CORN_ANALYTICS_ENDPOINT;
    if (ep && navigator.sendBeacon) {
      navigator.sendBeacon(ep, JSON.stringify(e));
    }
    return e;
  };
  api.saveLead = function (lead) {
    lead = Object.assign({ ts: new Date().toISOString(),
      visitor: ctx.visitor, utm: ctx.utm,
      referrer: ctx.referrer }, lead);
    appendLog(localStorage, LEAD_KEY, lead, 500);
    api.track("lead_submit", { sku: lead.interest || "" });
    var ep = global.CORN_LEAD_ENDPOINT;
    if (ep && navigator.sendBeacon) {
      navigator.sendBeacon(ep, JSON.stringify(lead));
    }
    return lead;
  };
  document.addEventListener("DOMContentLoaded", function () {
    api.track("pageview", {});
    document.querySelectorAll("[data-track]").forEach(function (el) {
      el.addEventListener("click", function () {
        api.track(el.dataset.track, { sku: el.dataset.sku || "",
                                      href: el.href || "" });
      });
    });
  });
})(typeof window !== "undefined" ? window : globalThis);
