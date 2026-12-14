"use strict";

// Only the published challenge sends events. Opening a local preview stays local.
window.recordChallengeEvent = (() => {
  if (location.origin !== "https://barnungames.github.io" || location.pathname !== "/11-moves/") {
    return () => {};
  }
  const endpoint = "https://eeorbywzsrxtecfiykgg.supabase.co/rest/v1/rpc/record_eleven_moves";
  const publishableKey = "sb_publishable_qHXf4XTL8g_BsRj13o1DKQ_821if61H";
  const query = new URLSearchParams(location.search);
  const isRedditComment = query.get("utm_source") === "reddit" &&
    query.get("utm_medium") === "community" && query.get("utm_campaign") === "11_moves" &&
    query.get("utm_content") === "mobilegaming";
  const source = isRedditComment ? "reddit_mobilegaming" : "other";
  const storageKey = "barnun.11moves.visit.v2." + source;
  const actions = ["open", "play", "retry", "download"];
  const inFlight = new Set();
  let state = null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.visit) &&
      Array.isArray(saved.pending) && Array.isArray(saved.sent)) state = saved;
  } catch { /* The game also works when session storage is disabled. */ }

  function persist() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  }

  async function send(action) {
    if (inFlight.has(action)) return;
    inFlight.add(action);
    try {
      const response = await fetch(endpoint, {
        method:"POST", keepalive:true, credentials:"omit", referrerPolicy:"no-referrer",
        headers:{"Content-Type":"application/json", apikey:publishableKey},
        body:JSON.stringify({p_visit:state.visit, p_action:source + ":" + action})
      });
      if (response.ok) {
        state.pending = state.pending.filter(item => item !== action);
        state.sent.push(action);
        persist();
      }
    } catch { /* Pending events can be retried on reconnection or a later action. */ }
    finally { inFlight.delete(action); }
  }

  function flush() {
    if (state) for (const action of state.pending) if (actions.includes(action)) void send(action);
  }

  function record(action) {
    if (!actions.includes(action) || !globalThis.crypto?.randomUUID) return;
    if (!state) state = {visit:crypto.randomUUID(), pending:[], sent:[]};
    if (!state.pending.includes(action) && !state.sent.includes(action)) {
      state.pending.push(action);
      persist();
    }
    flush();
  }

  function recordVisibleOpen() {
    if (document.visibilityState === "visible") record("open");
  }
  window.addEventListener("online", flush);
  window.addEventListener("pageshow", recordVisibleOpen);
  document.addEventListener("visibilitychange", recordVisibleOpen);
  recordVisibleOpen();
  return record;
})();
