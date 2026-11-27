/*!
 * Camera Wall Card for Home Assistant
 * MIT License. Independent implementation; no code from other cards.
 * One large focused camera plus a strip of thumbnails; jumps to a camera when its motion sensor turns on.
 */
const CARD_VERSION = "1.0.0";
// Reserved for a future optional supporter tier. Nothing is gated today.
const PRO_ENABLED = false;

const DEFAULTS = {
  title: "",
  cameras: [],
  thumb_interval: 10,
  update_interval: 1,
  show_capture_buttons: true,
  focus_motion: true,
  camera_view: "auto",
  thumb_position: "left",
};
const POSITIONS = ["left", "right", "top", "bottom", "none"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clampSec = (v, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0.5, n) : d; };
const asList = (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]);

const CSS = `
:host{display:block}
ha-card{overflow:hidden;position:relative}
.title{padding:12px 16px 0;font-size:1.2em;font-weight:500}
.wall{display:flex;gap:6px;padding:8px;box-sizing:border-box}
.wall.left{flex-direction:row}
.wall.right{flex-direction:row-reverse}
.wall.top{flex-direction:column}
.wall.bottom{flex-direction:column-reverse}
.thumbs{display:flex;gap:6px;flex:none}
.left .thumbs,.right .thumbs{flex-direction:column;width:22%;min-width:84px;max-width:180px;overflow-y:auto}
.top .thumbs,.bottom .thumbs{flex-direction:row;overflow-x:auto}
.top .thumb,.bottom .thumb{width:22%;min-width:96px;flex:none}
.thumb{position:relative;display:block;padding:0;border:2px solid transparent;border-radius:6px;background:#000;cursor:pointer;overflow:hidden;aspect-ratio:16/9;color:#fff}
.thumb.active{border-color:var(--primary-color,#03a9f4)}
.thumb.motion{border-color:var(--error-color,#db4437)}
.thumb:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:1px}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.tlabel,.mlabel{position:absolute;left:0;right:0;bottom:0;padding:2px 6px;font-size:.75em;background:rgba(0,0,0,.55);color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left}
.main{position:relative;flex:1;min-width:0;background:#000;border-radius:6px;overflow:hidden;aspect-ratio:16/9}
.main img,.main ha-camera-stream{width:100%;height:100%;object-fit:contain;display:block}
.mlabel{font-size:.9em;padding:4px 10px}
.btns{position:absolute;top:6px;right:6px;display:flex;gap:6px}
.btns button{border:0;border-radius:50%;width:32px;height:32px;background:rgba(0,0,0,.55);color:#fff;cursor:pointer;font-size:15px;line-height:32px;padding:0}
.btns button:focus-visible{outline:2px solid #fff}
.badge{position:absolute;top:6px;left:6px;padding:2px 8px;border-radius:10px;background:var(--error-color,#db4437);color:#fff;font-size:.75em}
.badge[hidden]{display:none}
.msg{padding:16px;opacity:.7}
`;

export class CameraWallCard extends HTMLElement {
  static getStubConfig() { return { cameras: [] }; }
  static getConfigElement() { return document.createElement("camera-wall-card-editor"); }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    if (!Array.isArray(config.cameras)) throw new Error("cameras must be a list");
    if (config.thumb_position !== undefined && !POSITIONS.includes(config.thumb_position)) {
      throw new Error("thumb_position must be one of " + POSITIONS.join(", "));
    }
    const cams = config.cameras.map((c) => {
      const o = typeof c === "string" ? { entity: c } : { ...c };
      if (!o.entity || typeof o.entity !== "string") throw new Error("Every camera needs an entity");
      o.motion = asList(o.motion_entity);
      return o;
    });
    this._config = { ...DEFAULTS, ...config, cameras: cams };
    this._config.thumb_interval = clampSec(config.thumb_interval, DEFAULTS.thumb_interval);
    this._config.update_interval = clampSec(config.update_interval, DEFAULTS.update_interval);
    if (!(this._active >= 0 && this._active < cams.length)) this._active = 0;
    this._prevMotion = null;
    this._build();
    this._restart();
    if (this._hass) { this._applyMotion(); this._refreshLabels(); this._refreshMain(); this._refreshThumbs(); }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._config) return;
    this._applyMotion();
    this._refreshLabels();
    if (first) { this._refreshMain(); this._refreshThumbs(); }
    if (this._stream) { this._stream.hass = hass; }
  }
  get hass() { return this._hass; }

  getCardSize() { return 4; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: 4 }; }
  connectedCallback() { this._restart(); }
  disconnectedCallback() { this._stop(); }

  _stop() {
    if (this._timers) { this._timers.forEach((t) => clearInterval(t)); this._timers = null; }
  }
  _restart() {
    this._stop();
    if (!this._config || !this.isConnected) return;
    this._timers = [
      setInterval(() => this._refreshMain(), this._config.update_interval * 1000),
      setInterval(() => this._refreshThumbs(), this._config.thumb_interval * 1000),
    ];
  }

  _url(entityId) {
    const st = this._hass?.states?.[entityId];
    const pic = st?.attributes?.entity_picture;
    if (!pic) return "";
    const base = typeof this._hass.hassUrl === "function" ? this._hass.hassUrl(pic) : pic;
    return base + (base.includes("?") ? "&" : "?") + "_cwc=" + Date.now();
  }
  _name(cam) {
    return cam.name ?? this._hass?.states?.[cam.entity]?.attributes?.friendly_name ?? cam.entity;
  }
  _motionOn(cam) {
    return cam.motion.some((id) => this._hass?.states?.[id]?.state === "on");
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config;
    if (!c.cameras.length) {
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="msg">Add at least one camera</div></ha-card>`;
      this._stream = null;
      return;
    }
    const pos = c.thumb_position;
    const showThumbs = pos !== "none" && c.cameras.length > 1;
    const thumbs = showThumbs ? c.cameras.map((cam, i) =>
      `<button type="button" class="thumb" data-i="${i}" aria-label="${esc(cam.name ?? cam.entity)}"><img alt="" loading="lazy"><span class="tlabel"></span></button>`).join("") : "";
    const capture = c.show_capture_buttons ? `<div class="btns"><button type="button" class="snap" aria-label="Save snapshot" title="Save snapshot">&#128247;</button></div>` : "";
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>${c.title ? `<div class="title">${esc(c.title)}</div>` : ""}<div class="wall ${pos === "none" ? "left" : pos}">${showThumbs ? `<div class="thumbs">${thumbs}</div>` : ""}<div class="main"><img class="mimg" alt=""><span class="badge" hidden>Motion</span><span class="mlabel"></span>${capture}</div></div></ha-card>`;
    this._stream = null;
    this.shadowRoot.querySelector(".thumbs")?.addEventListener("click", (ev) => {
      const b = ev.target.closest?.(".thumb");
      if (b) this._focus(Number(b.dataset.i));
    });
    this.shadowRoot.querySelector(".snap")?.addEventListener("click", () => this._snapshot());
    this._setActiveClasses();
  }

  _focus(i) {
    if (!(i >= 0 && i < this._config.cameras.length)) return;
    this._active = i;
    this._setActiveClasses();
    this._refreshLabels();
    this._refreshMain(true);
  }
  _setActiveClasses() {
    this.shadowRoot?.querySelectorAll(".thumb").forEach((t) => t.classList.toggle("active", Number(t.dataset.i) === this._active));
  }

  _applyMotion() {
    const cams = this._config.cameras;
    const now = cams.map((c) => this._motionOn(c));
    const prev = this._prevMotion;
    this._prevMotion = now;
    this.shadowRoot?.querySelectorAll(".thumb").forEach((t) => t.classList.toggle("motion", !!now[Number(t.dataset.i)]));
    if (!this._config.focus_motion) return;
    // Focus the first camera whose motion just started (or is already on at first load).
    const idx = now.findIndex((on, i) => on && !(prev && prev[i]));
    if (idx >= 0 && idx !== this._active) this._focus(idx);
  }

  _refreshLabels() {
    const root = this.shadowRoot;
    if (!root || !this._config.cameras.length) return;
    const cam = this._config.cameras[this._active];
    const ml = root.querySelector(".mlabel");
    if (ml) ml.textContent = this._name(cam);
    const badge = root.querySelector(".badge");
    if (badge) badge.hidden = !this._motionOn(cam);
    root.querySelectorAll(".thumb").forEach((t) => {
      const l = t.querySelector(".tlabel");
      if (l) l.textContent = this._name(this._config.cameras[Number(t.dataset.i)]);
    });
  }

  _wantLive() {
    const v = this._config.camera_view;
    return (v === "live") && typeof customElements !== "undefined" && !!customElements.get("ha-camera-stream");
  }
  _refreshMain(force) {
    const root = this.shadowRoot;
    if (!root || !this._hass || !this._config.cameras.length) return;
    const cam = this._config.cameras[this._active];
    const main = root.querySelector(".main");
    if (this._wantLive()) {
      const st = this._hass.states[cam.entity];
      if (!st) return;
      if (!this._stream || this._streamFor !== cam.entity) {
        root.querySelector(".mimg")?.setAttribute("hidden", "");
        this._stream?.remove();
        this._stream = document.createElement("ha-camera-stream");
        this._stream.muted = true;
        this._stream.controls = false;
        main.insertBefore(this._stream, main.firstChild);
        this._streamFor = cam.entity;
      }
      this._stream.hass = this._hass;
      this._stream.stateObj = st;
      return;
    }
    if (this._stream) { this._stream.remove(); this._stream = null; root.querySelector(".mimg")?.removeAttribute("hidden"); }
    const img = root.querySelector(".mimg");
    const url = this._url(cam.entity);
    if (img && url) img.src = url;
    else if (img && force) img.removeAttribute("src");
  }
  _refreshThumbs() {
    if (!this.shadowRoot || !this._hass) return;
    this.shadowRoot.querySelectorAll(".thumb").forEach((t) => {
      const url = this._url(this._config.cameras[Number(t.dataset.i)].entity);
      const img = t.querySelector("img");
      if (url) img.src = url;
    });
  }

  async _snapshot() {
    const cam = this._config.cameras[this._active];
    const url = this._url(cam.entity);
    if (!url) return false;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${cam.entity.replace(/[^\w.-]/g, "_")}-${new Date().toISOString().replace(/[:.]/g, "-")}.jpg`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return true;
    } catch (e) { return false; }
  }
}

const EDITOR_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "cameras", selector: { entity: { multiple: true, filter: { domain: "camera" } } } },
  { name: "thumb_position", selector: { select: { mode: "dropdown", options: POSITIONS.map((p) => ({ value: p, label: p })) } } },
  { name: "camera_view", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "auto (still images)" }, { value: "live", label: "live (stream)" }] } } },
  { name: "focus_motion", selector: { boolean: {} } },
  { name: "show_capture_buttons", selector: { boolean: {} } },
  { name: "update_interval", selector: { number: { min: 0.5, max: 60, step: 0.5, mode: "box", unit_of_measurement: "s" } } },
  { name: "thumb_interval", selector: { number: { min: 0.5, max: 300, step: 0.5, mode: "box", unit_of_measurement: "s" } } },
];

export class CameraWallCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this._render(); }
  set hass(h) { this._hass = h; if (this._form) this._form.hass = h; }
  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => s.name.replace(/_/g, " ");
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const prev = this._config || {};
        const config = { ...prev, ...ev.detail.value };
        // Keep object-form camera rows (name, motion_entity) when the picked ids are unchanged
        const byId = new Map((prev.cameras || []).filter((c) => typeof c === "object").map((c) => [c.entity, c]));
        config.cameras = (ev.detail.value.cameras || []).map((id) => byId.get(id) || { entity: id });
        if (config.title === "") delete config.title;
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = EDITOR_SCHEMA;
    const cfg = { ...DEFAULTS, ...this._config };
    cfg.cameras = (cfg.cameras || []).map((c) => (typeof c === "string" ? c : c.entity));
    this._form.data = cfg;
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("camera-wall-card")) customElements.define("camera-wall-card", CameraWallCard);
  if (!customElements.get("camera-wall-card-editor")) customElements.define("camera-wall-card-editor", CameraWallCardEditor);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === "camera-wall-card")) {
    window.customCards.push({ type: "camera-wall-card", name: "Camera Wall Card", description: "One focused camera with a thumbnail strip; jumps to the camera with motion.", preview: false });
  }
  console.info(`%c CAMERA-WALL-CARD %c v${CARD_VERSION} `, "color:white;background:#03a9f4;font-weight:700", "color:#03a9f4;background:white");
}
