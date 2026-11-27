import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { mockHass } from "./fixtures.mjs";

const dom = new JSDOM("<!doctype html><body></body>", { pretendToBeVisual: true, url: "http://localhost/" });
for (const k of ["window", "document", "HTMLElement", "customElements", "CustomEvent", "Event"]) {
  Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true });
}
await import("../camera-wall-card.js");

const CAMS = [
  { entity: "camera.front", motion_entity: "binary_sensor.front_motion" },
  { entity: "camera.back", motion_entity: ["binary_sensor.back_motion", "binary_sensor.back_gate"] },
  "camera.garage",
];
const make = (config = {}, hass = mockHass()) => {
  const el = document.createElement("camera-wall-card");
  document.body.appendChild(el);
  el.setConfig({ cameras: CAMS, ...config });
  el.hass = hass;
  return el;
};
const withState = (hass, id, state) => ({ ...hass, states: { ...hass.states, [id]: { ...hass.states[id], state } } });
const q = (el, s) => el.shadowRoot.querySelector(s);
const qa = (el, s) => [...el.shadowRoot.querySelectorAll(s)];

test("registers element, editor and customCards entry", () => {
  assert.ok(customElements.get("camera-wall-card"));
  assert.ok(customElements.get("camera-wall-card-editor"));
  assert.ok(window.customCards.some((c) => c.type === "camera-wall-card"));
});
test("rejects bad config", () => {
  const el = document.createElement("camera-wall-card");
  assert.throws(() => el.setConfig(null));
  assert.throws(() => el.setConfig({}));
  assert.throws(() => el.setConfig({ cameras: [{ name: "x" }] }));
  assert.throws(() => el.setConfig({ cameras: ["camera.a"], thumb_position: "middle" }));
});
test("empty camera list shows a hint", () => {
  const el = make({ cameras: [] });
  assert.match(el.shadowRoot.textContent, /Add at least one camera/);
});
test("renders main view and one thumbnail per camera, first is active", () => {
  const el = make();
  assert.equal(qa(el, ".thumb").length, 3);
  assert.ok(qa(el, ".thumb")[0].classList.contains("active"));
  assert.equal(q(el, ".mlabel").textContent, "Front porch");
});
test("image urls go through hassUrl and carry a cache-busting query", () => {
  const el = make();
  const src = q(el, ".mimg").getAttribute("src");
  assert.match(src, /^http:\/\/ha\.local:8123\/api\/camera_proxy\/camera\.front\?token=aaa&_cwc=\d+$/);
  assert.match(qa(el, ".thumb img")[1].getAttribute("src"), /camera\.back\?token=bbb&_cwc=/);
});
test("works without hassUrl (relative picture path)", () => {
  const h = mockHass(); delete h.hassUrl;
  const el = make({}, h);
  assert.match(q(el, ".mimg").getAttribute("src"), /^\/api\/camera_proxy\/camera\.front/);
});
test("clicking a thumbnail focuses that camera", () => {
  const el = make();
  qa(el, ".thumb")[1].click();
  assert.equal(q(el, ".mlabel").textContent, "Back yard");
  assert.ok(qa(el, ".thumb")[1].classList.contains("active"));
  assert.ok(!qa(el, ".thumb")[0].classList.contains("active"));
  assert.match(q(el, ".mimg").getAttribute("src"), /camera\.back/);
});
test("motion switches focus to the camera that triggered", () => {
  const el = make();
  el.hass = withState(mockHass(), "binary_sensor.back_gate", "on");
  assert.equal(q(el, ".mlabel").textContent, "Back yard");
  assert.ok(qa(el, ".thumb")[1].classList.contains("motion"));
  assert.equal(q(el, ".badge").hidden, false);
});
test("motion already on at first load focuses that camera", () => {
  const el = make({}, withState(mockHass(), "binary_sensor.back_motion", "on"));
  assert.equal(q(el, ".mlabel").textContent, "Back yard");
});
test("focus_motion false keeps the chosen camera but still marks motion", () => {
  const el = make({ focus_motion: false });
  el.hass = withState(mockHass(), "binary_sensor.back_motion", "on");
  assert.equal(q(el, ".mlabel").textContent, "Front porch");
  assert.ok(qa(el, ".thumb")[1].classList.contains("motion"));
});
test("a motion sensor that stays on does not steal focus after a manual pick", () => {
  const h = withState(mockHass(), "binary_sensor.back_motion", "on");
  const el = make({}, h);
  qa(el, ".thumb")[2].click();
  el.hass = { ...h };
  assert.equal(q(el, ".mlabel").textContent, "Garage <b>1</b>");
});
test("camera names are escaped, not injected as HTML", () => {
  const el = make();
  assert.equal(q(el, ".mlabel").querySelector("b"), null);
  assert.equal(qa(el, ".tlabel")[2].querySelector("b"), null);
  assert.equal(qa(el, ".tlabel")[2].textContent, "Garage <b>1</b>");
});
test("name override and title", () => {
  const el = make({ title: "Outside <i>", cameras: [{ entity: "camera.front", name: "Door" }, "camera.back"] });
  assert.equal(q(el, ".mlabel").textContent, "Door");
  assert.equal(q(el, ".title").textContent, "Outside <i>");
  assert.equal(q(el, ".title i"), null);
});
test("thumb_position none or single camera hides the strip; position class applied", () => {
  assert.equal(q(make({ thumb_position: "none" }), ".thumbs"), null);
  assert.equal(q(make({ cameras: ["camera.front"] }), ".thumbs"), null);
  assert.ok(q(make({ thumb_position: "bottom" }), ".wall").classList.contains("bottom"));
});
test("capture button can be hidden", () => {
  assert.ok(q(make(), ".snap"));
  assert.equal(q(make({ show_capture_buttons: false }), ".snap"), null);
});
test("intervals are clamped to 0.5s and timers stop on disconnect", () => {
  const el = make({ update_interval: 0.1, thumb_interval: "x" });
  assert.equal(el._config.update_interval, 0.5);
  assert.equal(el._config.thumb_interval, 10);
  assert.equal(el._timers.length, 2);
  el.remove();
  assert.equal(el._timers, null);
  document.body.appendChild(el);
  assert.equal(el._timers.length, 2);
  el.remove();
});
test("refresh tick updates the image src", async () => {
  const el = make();
  const a = q(el, ".mimg").getAttribute("src");
  await new Promise((r) => setTimeout(r, 5));
  el._refreshMain();
  assert.notEqual(q(el, ".mimg").getAttribute("src"), a);
  el.remove();
});
test("camera_view live uses ha-camera-stream when available", () => {
  customElements.define("ha-camera-stream", class extends HTMLElement {});
  const el = make({ camera_view: "live" });
  const s = q(el, "ha-camera-stream");
  assert.ok(s);
  assert.equal(s.stateObj.attributes.friendly_name, "Front porch");
  qa(el, ".thumb")[1].click();
  assert.equal(q(el, "ha-camera-stream").stateObj.attributes.friendly_name, "Back yard");
  el.remove();
});
test("snapshot downloads the current image", async () => {
  const el = make();
  const calls = [];
  globalThis.fetch = async (u) => { calls.push(u); return { ok: true, blob: async () => new Blob(["x"]) }; };
  dom.window.URL.createObjectURL = () => "blob:x"; dom.window.URL.revokeObjectURL = () => {};
  globalThis.URL = dom.window.URL;
  let clicked = null;
  dom.window.HTMLAnchorElement.prototype.click = function () { clicked = this.download; };
  assert.equal(await el._snapshot(), true);
  assert.match(calls[0], /camera\.front/);
  assert.match(clicked, /^camera\.front-\d{4}-/);
  globalThis.fetch = async () => ({ ok: false });
  assert.equal(await el._snapshot(), false);
  el.remove();
});
test("editor emits config-changed and keeps object camera rows", () => {
  const ed = document.createElement("camera-wall-card-editor");
  document.body.appendChild(ed);
  ed.setConfig({ cameras: [{ entity: "camera.front", name: "Door", motion_entity: "binary_sensor.front_motion" }], title: "T" });
  const form = ed.querySelector("ha-form");
  assert.deepEqual(form.data.cameras, ["camera.front"]);
  let got;
  ed.addEventListener("config-changed", (e) => { got = e.detail.config; });
  form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, cameras: ["camera.front", "camera.back"], title: "" } } }));
  assert.equal(got.cameras[0].name, "Door");
  assert.deepEqual(got.cameras[1], { entity: "camera.back" });
  assert.equal("title" in got, false);
});
