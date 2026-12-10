import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../analytics.js", import.meta.url), "utf8");
const css = await readFile(new URL("../analytics.css", import.meta.url), "utf8");
const TEST_ID = "G-TEST123456";
const KEY = "lantian_analytics_consent_v1";

// Verify current production configuration: active by default, no banner, real GA4 ID.
assert.match(source, /const ANALYTICS_ENABLED = true;/, "Production analytics should be enabled");
assert.match(source, /const REQUIRE_CONSENT = false;/, "Production analytics runs without a consent popup");
assert.match(source, /const MEASUREMENT_ID = "G-[A-Z0-9]{6,20}";/, "Production source must configure a valid GA4 ID");

const testActiveSource = source.replace(/const MEASUREMENT_ID = "[^"]*";/, `const MEASUREMENT_ID = "${TEST_ID}";`);
const testPausedSource = testActiveSource.replace("const ANALYTICS_ENABLED = true;", "const ANALYTICS_ENABLED = false;");
const testOptInSource = testActiveSource.replace("const REQUIRE_CONSENT = false;", "const REQUIRE_CONSENT = true;");
assert.notEqual(source, testActiveSource, "Production source must not contain the test measurement ID");

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.nodeType = 1;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.parentElement = null;
    this.hidden = false;
    this.disabled = false;
    this.textContent = "";
    this.className = "";
  }
  append(...children) { children.forEach(child => { child.parentElement = this; this.children.push(child); }); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? (name === "href" ? this.href ?? null : null); }
  addEventListener(name, handler) { (this.listeners[name] ||= []).push(handler); }
  dispatch(name, event = {}) { for (const handler of this.listeners[name] || []) handler({ target: this, ...event }); }
  focus() { this.focused = true; }
  matches(selector) {
    if (selector.startsWith(".")) return this.className.split(/\s+/).includes(selector.slice(1));
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    if (selector === "a[href]") return this.tagName === "A" && this.getAttribute("href") !== null;
    if (selector.startsWith("[")) return this.getAttribute(selector.slice(1, -1)) !== null;
    return this.tagName.toLowerCase() === selector;
  }
  closest(selectors) {
    for (let node = this; node; node = node.parentElement) {
      if (selectors.split(",").some(selector => node.matches(selector.trim()))) return node;
    }
    return null;
  }
}

const descendants = node => [node, ...node.children.flatMap(descendants)];

function environment(options = {}) {
  const listeners = {}, cookieWrites = [], storageCalls = [], values = new Map();
  if (options.choice) values.set(KEY, options.choice);
  const head = new Element("head"), body = new Element("body");
  const script = new Element("script");
  script.src = "https://www.photovoltaicpanels.com.cn/analytics.js?v=test";
  const pathname = options.pathname || "/products/details/storage-air-215kwh.html";
  const document = {
    head, body, currentScript: script, readyState: options.loading ? "loading" : "complete",
    referrer: "https://example.com/referral?email=private@example.com#private-fragment",
    createElement: tag => new Element(tag),
    addEventListener(name, handler) { (listeners[name] ||= []).push(handler); }
  };
  let cookies = "_ga=own; _ga_TEST123456=test-stream; _ga_P2KJHXDBS2=production-stream; _ga_OTHER999=unrelated; session=keep";
  Object.defineProperty(document, "cookie", {
    get: () => cookies,
    set: value => {
      cookieWrites.push(value);
      const name = value.split("=")[0];
      cookies = cookies.split(";").filter(part => part.trim().split("=")[0] !== name).join(";");
    }
  });
  const navigator = { doNotTrack: options.dnt, globalPrivacyControl: options.gpc };
  const window = {
    location: {
      href: `https://www.photovoltaicpanels.com.cn${pathname}?email=private@example.com#message`,
      pathname,
      hostname: "www.photovoltaicpanels.com.cn"
    },
    localStorage: {
      getItem(key) { storageCalls.push(["read", key]); if (options.readFailure) throw new Error("storage blocked"); return values.get(key) ?? null; },
      setItem(key, value) { storageCalls.push(["write", key, value]); if (options.writeFailure) throw new Error("storage full"); values.set(key, value); }
    },
    addEventListener(name, handler) { (listeners[name] ||= []).push(handler); }
  };
  const context = vm.createContext({ window, document, navigator, URL, Date, Set, Object });
  let code = testActiveSource;
  if (options.mode === "production") code = source;
  else if (options.mode === "paused") code = testPausedSource;
  else if (options.mode === "optin") code = testOptInSource;
  if (options.noID) code = code.replace(/const MEASUREMENT_ID = "[^"]*";/, 'const MEASUREMENT_ID = "";');
  vm.runInContext(code, context);

  const emit = (name, event = {}) => (listeners[name] || []).forEach(handler => handler(event));
  const buttons = () => descendants(body).filter(node => node.tagName === "BUTTON");
  const button = text => buttons().find(node => node.textContent === text);
  const googleScripts = () => head.children.filter(node => node.tagName === "SCRIPT" && node.src?.includes("googletagmanager.com"));
  const commands = () => (window.dataLayer || []).map(args => Array.from(args));
  const events = name => commands().filter(args => args[0] === "event" && (!name || args[1] === name));
  const accept = () => button("Accept analytics")?.dispatch("click");
  const reject = () => button("Reject analytics")?.dispatch("click");
  const load = () => googleScripts()[0]?.onload();
  const clickLink = (href, className = "", parentClass = "", asTextNode = false, extraAttrs = {}) => {
    const parent = new Element("div"), anchor = new Element("a"), inner = new Element("span");
    parent.className = parentClass;
    anchor.className = className;
    anchor.setAttribute("href", href);
    for (const [k, v] of Object.entries(extraAttrs)) anchor.setAttribute(k, v);
    parent.append(anchor); anchor.append(inner); body.append(parent);
    const event = { target: asTextNode ? { nodeType: 3, parentElement: inner } : inner, prevented: false, preventDefault() { this.prevented = true; } };
    emit("click", event);
    return event;
  };
  return { window, navigator, document, values, cookieWrites, storageCalls, button, googleScripts, commands, events, accept, reject, load, clickLink, emit, rerun: () => vm.runInContext(code, context), listeners, body, head };
}

// 1. Default production behavior: active on first visit, no consent banner or CSS injected, ads denied.
const prod = environment({ mode: "production" });
assert.equal(prod.head.children.filter(n => n.tagName === "LINK").length, 0, "No consent stylesheet injected when REQUIRE_CONSENT=false");
assert.equal(prod.body.children.length, 0, "No consent popup or floating preferences button created");
assert.equal(prod.googleScripts().length, 1);
assert.equal(prod.googleScripts()[0].src, "https://www.googletagmanager.com/gtag/js?id=G-P2KJHXDBS2");
assert.equal(prod.events().length, 0, "Wait for gtag script load before firing page_view");
prod.load();
prod.rerun();
assert.equal(prod.googleScripts().length, 1, "Idempotent script load");
assert.equal(prod.events("page_view").length, 1);
assert.equal(prod.window.LantianAnalytics.getState().enabled, true);
assert.equal(prod.window.LantianAnalytics.getState().paused, false);

const config = prod.commands().find(args => args[0] === "config")[2];
assert.equal(config.send_page_view, false);
assert.equal(config.allow_google_signals, false);
assert.equal(config.allow_ad_personalization_signals, false);
assert.equal(config.cookie_expires, 90 * 24 * 60 * 60);
assert.equal(config.cookie_update, false);
assert.equal(config.cookie_flags, "SameSite=Lax;Secure");
assert.equal(config.linker.accept_incoming, false);
assert.equal(config.page_location, "https://www.photovoltaicpanels.com.cn/products/details/storage-air-215kwh.html");
assert.equal(config.page_referrer, "https://example.com/referral");
for (const command of prod.commands().filter(args => args[0] === "consent")) {
  for (const name of ["ad_storage", "ad_user_data", "ad_personalization"]) assert.equal(command[2][name], "denied");
}

// 2. WhatsApp click attribution: slot, page_type, product_id; never leaks phone/message/email.
const click = prod.clickLink("https://wa.me/8615224220207?text=Secret%20message", "whatsapp-float");
assert.equal(click.prevented, false, "Analytics must never block WhatsApp navigation");
assert.equal(prod.events("whatsapp_click").length, 1);
assert.deepEqual(JSON.parse(JSON.stringify(prod.events("whatsapp_click")[0][2])), {
  contact_method: "whatsapp",
  button_location: "floating",
  page_type: "product",
  page_path: "/products/details/storage-air-215kwh.html",
  product_id: "storage-air-215kwh"
});
assert(!JSON.stringify(prod.commands()).includes("8615224220207"));
assert(!JSON.stringify(prod.commands()).includes("Secret"));
assert(!JSON.stringify(prod.commands()).includes("private@example.com"));

// Non-WhatsApp or HTTP links ignored.
prod.clickLink("https://example.com/wa.me");
prod.clickLink("https://wa.me.evil.example/861234");
prod.clickLink("http://wa.me/861234");
assert.equal(prod.events("whatsapp_click").length, 1);

for (const [parent, location, attrs] of [
  ["site-header", "header", {}],
  ["contact-section", "contact", {}],
  ["catalog-dialog", "compare_modal", {}],
  ["sizing-tool", "calculator", {}],
  ["catalog-specifications", "spec_table", {}],
  ["", "custom_slot", { "data-wa-slot": "custom_slot" }]
]) {
  prod.clickLink("https://api.whatsapp.com/send?phone=private&text=private", "", parent, true, attrs);
  assert.equal(prod.events("whatsapp_click").at(-1)[2].button_location, location);
}

// 3. Privacy opt-out via revoke(): stops events, sets disable flag, clears only own GA cookies.
const beforeRevoke = prod.events().length;
prod.window.LantianAnalytics.revoke();
assert.equal(prod.values.get(KEY), "rejected");
assert.equal(prod.window["ga-disable-G-P2KJHXDBS2"], true);
assert.equal(prod.window.LantianAnalytics.getState().enabled, false);
prod.clickLink("https://wa.me/861234?text=private");
assert.equal(prod.events().length, beforeRevoke);
assert(prod.cookieWrites.some(value => value.startsWith("_ga=")));
assert(prod.cookieWrites.some(value => value.startsWith("_ga_P2KJHXDBS2=")));
assert(prod.cookieWrites.every(value => !value.startsWith("_ga_OTHER999=") && !value.startsWith("session=")));

// Returning opted-out visitor never loads Google scripts.
const rejected = environment({ choice: "rejected" });
assert.equal(rejected.googleScripts().length, 0);
assert.equal(rejected.window.dataLayer, undefined);
assert.equal(rejected.window.LantianAnalytics.getState().enabled, false);

// 4. DNT / GPC privacy signals override default-on analytics.
for (const option of [{ dnt: "1" }, { dnt: "yes" }, { gpc: true }, { gpc: true, choice: "accepted" }]) {
  const privateBrowser = environment(option);
  assert.equal(privateBrowser.googleScripts().length, 0);
  assert.equal(privateBrowser.window.LantianAnalytics.getState().enabled, false);
  assert.equal(privateBrowser.window.LantianAnalytics.getState().blockedByPrivacySignal, true);
}
const dynamicGpc = environment(); dynamicGpc.load();
dynamicGpc.navigator.globalPrivacyControl = true;
dynamicGpc.clickLink("https://wa.me/861234");
assert.equal(dynamicGpc.events("whatsapp_click").length, 0);
assert.equal(dynamicGpc.window[`ga-disable-${TEST_ID}`], true);

// 5. Cross-tab opt-out synchronization and missing ID safety.
const crossTab = environment(); crossTab.load();
crossTab.values.set(KEY, "rejected"); crossTab.emit("storage", { key: KEY });
crossTab.clickLink("https://wa.me/861234");
assert.equal(crossTab.events("whatsapp_click").length, 0);

const noID = environment({ noID: true });
assert.equal(noID.googleScripts().length, 0);
assert.equal(noID.window.LantianAnalytics.getState().configured, false);

// 6. Optional paused mode and opt-in consent mode remain intact if ever toggled.
const paused = environment({ mode: "paused", choice: "accepted" });
assert.equal(paused.window.LantianAnalytics.getState().paused, true);
assert.equal(paused.googleScripts().length, 0);
assert.equal(paused.head.children.length, 0);

const optIn = environment({ mode: "optin" });
assert.equal(optIn.googleScripts().length, 0);
optIn.accept();
assert.equal(optIn.googleScripts().length, 1);
optIn.load();
assert.equal(optIn.events("page_view").length, 1);

assert.match(css, /prefers-reduced-motion/);
assert.match(css, /:focus-visible/);

console.log(JSON.stringify({
  passed: true,
  production: "enabled-no-banner-with-optout",
  checks: [
    "active by default without popup",
    "ads and Google signals denied",
    "sanitized URLs without query/fragment",
    "granular WhatsApp click attribution without PII",
    "privacy-notice opt-out and exact cookie cleanup",
    "DNT/GPC override",
    "cross-tab opt-out sync",
    "paused and opt-in fallback modes intact"
  ]
}, null, 2));
