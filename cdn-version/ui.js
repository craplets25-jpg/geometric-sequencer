import { EXPRESSION_CONTROLS } from "./expression-config.js";
import { BaseView } from "./views/base-view.js";
import { LayoutView } from "./views/layout-view.js";
import { TransportView } from "./views/transport-view.js";
import { MidiClockView } from "./views/midi-clock-view.js";
import { ChannelsView } from "./views/channels-view.js";
import { EmitterView } from "./views/emitter-view.js";
import { CanvasView } from "./views/canvas-view.js";
import { ScaleView } from "./views/scale-view.js";
import { NoteMappingView } from "./views/note-mapping-view.js";
import { VelocityView } from "./views/velocity-view.js";
import { ExpressionView } from "./views/expression-view.js";
import { ToolsView } from "./views/tools-view.js";
import { cloneState } from "./views/helpers.js";

const FAMILY_LABELS = {
  kick: "Kick",
  hat: "Hat",
  strings: "Strings",
  dots: "Dots"
};

function stepperMarkup(id, label, value) {
    return `
      <div class="dial-box compact-box">
        <span class="mini-label">${label}</span>
        <div class="stepper-row">
          <button id="${id}-dec" class="tiny-button">-</button>
          <div id="val-${id}" class="stepper-value">${value}</div>
          <button id="${id}-inc" class="tiny-button">+</button>
        </div>
      </div>
    `;
}

function emitterMarkup(index) {
    const slotClass = index === 0 ? "slot-title slot-title-a" : "slot-title slot-title-b";
    return `
      <div class="card emitter-panel module-card span-2" id="emitter-view-${index}">
        <div class="slot-header">
          <h2 class="${slotClass}">Slot ${index + 1}</h2>
          <span id="val-emit-${index}-dir" class="slot-dir">↘</span>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Position</span><span id="val-emit-${index}-pos">0, 0</span></div>
          <div class="axis-grid">
            <button id="emit-${index}-x-dec" class="tiny-button">-</button>
            <div class="axis-label">X</div>
            <button id="emit-${index}-x-inc" class="tiny-button">+</button>
            <button id="emit-${index}-y-dec" class="tiny-button">-</button>
            <div class="axis-label">Y</div>
            <button id="emit-${index}-y-inc" class="tiny-button">+</button>
          </div>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Direction</span><span id="val-emit-${index}-vector">↘</span></div>
          <div class="dir-grid">
            <button id="emit-${index}-dir-dr" class="tiny-button">↘</button>
            <button id="emit-${index}-dir-dl" class="tiny-button">↙</button>
            <button id="emit-${index}-dir-ur" class="tiny-button">↗</button>
            <button id="emit-${index}-dir-ul" class="tiny-button">↖</button>
          </div>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Spawn</span><span id="val-emit-${index}-freq">1/2</span></div>
          <div class="module-section-copy" id="val-emit-${index}-grid">1/2 GRID</div>
          <div class="control-grid cols-2">
            ${stepperMarkup(`emit-${index}-num`, "NUM", 1)}
            ${stepperMarkup(`emit-${index}-den`, "DEN", 2)}
          </div>
        </div>

        <div class="control-group compact-last">
          <div class="label-row"><span>Energy Loss</span><span id="val-emit-${index}-life">Med</span></div>
          <input type="range" id="emit-${index}-life" min="1" max="100" value="50">
          <div class="module-section-copy">Per-collision energy loss after the first hit.</div>
        </div>
      </div>
    `;
}

function routingBlockMarkup(family) {
    return `
      <div class="dial-box compact-box routing-block">
        <span class="mini-label">${FAMILY_LABELS[family]} Route</span>
        <div id="val-route-${family}" class="route-status">Use default</div>
        <select id="route-${family}-select" class="stacked-select"></select>
        <div class="stepper-row route-channel-row">
          <button id="ch-${family}-dec" class="tiny-button">-</button>
          <div id="val-ch-${family}" class="stepper-value">1</div>
          <button id="ch-${family}-inc" class="tiny-button">+</button>
        </div>
      </div>
    `;
}

function directionStepperGroup(prefix, title, values) {
    return `
      <div class="module-section control-group compact-last">
        <div class="module-section-header">
          <span class="module-section-title">${title}</span>
        </div>
        <div class="control-grid cols-2">
          ${stepperMarkup(`${prefix}-dr`, "↘ DR", values[0])}
          ${stepperMarkup(`${prefix}-dl`, "↙ DL", values[1])}
          ${stepperMarkup(`${prefix}-ur`, "↗ UR", values[2])}
          ${stepperMarkup(`${prefix}-ul`, "↖ UL", values[3])}
        </div>
      </div>
    `;
}

function velocityFamilyMarkup(family, velocity, durationNum, durationDen, polyphony) {
    return `
      <div class="module-section control-group compact-last">
        <div class="module-section-header">
          <span class="module-section-title">${FAMILY_LABELS[family]}</span>
          <span id="val-vel-${family}">${velocity}</span>
        </div>
        <input type="range" id="vel-${family}" min="1" max="127" value="${velocity}">
        <div class="module-section-copy">Duration ${durationNum}/${durationDen}</div>
        <div class="control-grid cols-2">
          ${stepperMarkup(`dur-${family}-num`, "LEN NUM", durationNum)}
          ${stepperMarkup(`dur-${family}-den`, "LEN DEN", durationDen)}
        </div>
        <div class="module-section-copy">Voices</div>
        ${stepperMarkup(`poly-${family}`, "POLY", polyphony)}
      </div>
    `;
}

function expressionControlMarkup(family, parameter, spec) {
    return `
      <div class="control-group compact-last">
        <div class="label-row"><span>${spec.label}</span><span id="val-cc-${family}-${parameter}">${spec.format(spec.defaultValue)}</span></div>
        <input
          type="range"
          id="cc-${family}-${parameter}"
          min="${spec.min}"
          max="${spec.max}"
          step="${spec.step}"
          value="${spec.defaultValue}"
        >
        <select id="cc-assign-${family}-${parameter}"></select>
      </div>
    `;
}

function appMarkup() {
    return `
      <div class="app-row row-top">
        <div class="card transport-card module-card span-3" id="transport-view">
          <div class="transport-actions">
            <button id="play-btn" class="compact-button fill-button">RUN SEQUENCER</button>
          </div>
        </div>

        <div class="card module-card grid-layout-card span-3" id="layout-view">
          <h2>Grid Layout</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Width</span><span id="val-cols">24</span></div>
              <input type="range" id="slider-cols" min="8" max="32" value="24">
            </div>
            <div class="module-section control-group">
              <div class="label-row"><span>Height</span><span id="val-rows">16</span></div>
              <input type="range" id="slider-rows" min="8" max="32" value="16">
            </div>
            <div class="module-section control-group compact-last">
              <div class="label-row"><span>Vertical / Horizontal</span><span><span id="val-offv">4</span> / <span id="val-offh">2</span></span></div>
              <input type="range" id="slider-offv" min="1" max="15" value="4">
              <input type="range" id="slider-offh" class="stacked-range" min="1" max="15" value="2">
            </div>
          </div>
        </div>

        <div class="card module-card span-3" id="midi-clock-view">
          <h2>MIDI + Clock</h2>
          <div class="module-stack">
            <div class="module-section">
              <div class="control-grid cols-2">
                <div class="control-group control-span-all">
                  <div class="label-row"><span>Tempo</span><span id="val-speed">120 BPM</span></div>
                  <input type="range" id="slider-speed" min="20" max="240" step="1" value="120">
                </div>
                <div class="control-group row-action">
                  <span>Send Clock</span>
                  <button id="btn-clock-send" class="compact-button">OFF</button>
                </div>
                <div class="control-group row-action">
                  <span>Receive Clock</span>
                  <button id="btn-clock-recv" class="compact-button">OFF</button>
                </div>
                <div class="control-group control-span-all compact-last" id="clock-input-group">
                  <div class="label-row"><span>Clock Input</span><span id="val-clock-input">-</span></div>
                  <select id="midi-clock-input-select"></select>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="card module-card span-3" id="channels-view">
          <h2>Routing</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Default Output</span><span id="val-default-output">-</span></div>
              <select id="midi-port-select"></select>
            </div>
            <div class="module-section control-group compact-last">
              <div class="control-grid cols-2">
                ${routingBlockMarkup("kick")}
                ${routingBlockMarkup("hat")}
                ${routingBlockMarkup("strings")}
                ${routingBlockMarkup("dots")}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="app-row row-center">
        ${emitterMarkup(0)}
        <div class="canvas-wrapper module-card span-8" id="canvas-view">
          <canvas id="main-canvas" width="960" height="640"></canvas>
        </div>
        ${emitterMarkup(1)}
      </div>

      <div class="app-row row-bottom">
        <div class="card module-card span-3" id="scale-view">
          <h2>Scale + Direction</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Mode</span><span id="val-scale">Minor</span></div>
              <div class="button-strip button-strip-3">
                <button id="btn-scale-min" class="compact-button fill-button">MIN</button>
                <button id="btn-scale-maj" class="compact-button fill-button">MAJ</button>
                <button id="btn-scale-pen" class="compact-button fill-button">PEN</button>
              </div>
            </div>
            <div class="module-section control-group">
              <div class="label-row"><span>Dots Octave</span><span id="val-dot-octave">0 oct</span></div>
              <input type="range" id="dot-octave" min="-3" max="3" step="1" value="0">
            </div>
            ${directionStepperGroup("dot-note", "Dots Direction Map", [0, 2, 4, 6])}
            <div class="module-section control-group">
              <div class="label-row"><span>Strings Octave</span><span id="val-string-octave">0 oct</span></div>
              <input type="range" id="string-octave" min="-3" max="3" step="1" value="0">
            </div>
            ${directionStepperGroup("string-note", "Strings Direction Map", [0, 2, 4, 6])}
          </div>
        </div>

        <div class="card module-card note-mapping-card span-2" id="note-mapping-view">
          <h2>Drum Notes</h2>
          <div class="module-stack">
            <div class="module-section control-group compact-last">
              <div class="control-grid cols-1">
                ${stepperMarkup("map-kick", "KICK NOTE", 36)}
                ${stepperMarkup("map-hat", "HAT NOTE", 42)}
              </div>
            </div>
          </div>
        </div>

        <div class="card module-card span-2" id="velocity-view">
          <h2>Dynamics</h2>
          <div class="module-stack">
            ${velocityFamilyMarkup("kick", 100, 1, 8, 4)}
            ${velocityFamilyMarkup("hat", 70, 1, 16, 8)}
            ${velocityFamilyMarkup("strings", 90, 1, 16, 8)}
            ${velocityFamilyMarkup("dots", 90, 1, 16, 16)}
          </div>
        </div>

        <div class="card module-card span-3" id="expression-view">
          <h2>Expression CC</h2>
          <div class="module-stack">
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Strings</span>
              </div>
              ${Object.entries(EXPRESSION_CONTROLS.strings)
        .map(([parameter, spec]) => expressionControlMarkup("strings", parameter, spec))
        .join("")}
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Dots</span>
              </div>
              ${Object.entries(EXPRESSION_CONTROLS.dots)
        .map(([parameter, spec]) => expressionControlMarkup("dots", parameter, spec))
        .join("")}
            </div>
          </div>
        </div>

        <div class="card module-card tools-card span-2" id="tools-view">
          <h2>Tools</h2>
          <div class="module-stack">
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Mute Mask</span>
                <span id="val-mute">OFF</span>
              </div>
              <input type="range" id="slider-mute" min="0" max="8" value="0">
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Static Crosses</span>
                <span id="val-cross-mode-copy">Hold barriers</span>
              </div>
              <button id="btn-cross-mode" class="compact-button">STATIC OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Regrowth</span>
                <span id="val-regrowth-display">1 / 1</span>
              </div>
              <div class="module-section-copy">Refills cleared dots on a step-locked interval.</div>
              <button id="btn-regrowth-toggle" class="compact-button">REGROWTH OFF</button>
              <div class="module-section-copy" id="val-regrowth-grid">1/1 GRID</div>
              <div class="control-grid cols-2">
                ${stepperMarkup("regrowth-num", "NUM", 0)}
                ${stepperMarkup("regrowth-den", "DEN", 4)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Birth Decay</span>
                <span id="val-birth-decay">OFF</span>
              </div>
              <div class="module-section-copy">Passive strength loss applied every step from the moment a traveler is born.</div>
              <input type="range" id="slider-birth-decay" min="0" max="100" value="0">
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Traveler Lifetime</span>
                <span id="val-lifetime-cap-display">1 / 2</span>
              </div>
              <div class="module-section-copy">Maximum travel time in bars. 1/2 = half a bar, 1/1 = one bar, 2/1 = two bars.</div>
              <div class="module-section-copy" id="val-lifetime-cap-grid">1/1 GRID</div>
              <div class="control-grid cols-2">
                ${stepperMarkup("lifetime-cap-num", "NUM", 1)}
                ${stepperMarkup("lifetime-cap-den", "DEN", 2)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Lossless Crosses</span>
                <span id="val-crosses-lossless-state">OFF</span>
              </div>
              <button id="btn-crosses-lossless" class="compact-button">LOSSLESS OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Impact Dynamics</span>
              </div>
              <div class="module-section-copy">Modular-style trigger/CV controls for collision accent shaping.</div>
              <div class="module-section-header">
                <span class="module-section-title">Freshness Window</span>
                <span id="val-impact-freshness-window">8</span>
              </div>
              <input type="range" id="slider-impact-freshness-window" min="1" max="32" value="8">
              <div class="module-section-header">
                <span class="module-section-title">Dot Hardness</span>
                <span id="val-impact-dot-hardness">60%</span>
              </div>
              <input type="range" id="slider-impact-dot-hardness" min="0" max="100" value="60">
              <div class="module-section-header">
                <span class="module-section-title">Hat Attack Bias</span>
                <span id="val-impact-hat-attack-bias">70%</span>
              </div>
              <input type="range" id="slider-impact-hat-attack-bias" min="0" max="100" value="70">
              <div class="module-section-header">
                <span class="module-section-title">Dots Body Bias</span>
                <span id="val-impact-dots-body-bias">70%</span>
              </div>
              <input type="range" id="slider-impact-dots-body-bias" min="0" max="100" value="70">
              <div class="module-section-header">
                <span class="module-section-title">Repeat Damping</span>
                <span id="val-impact-repeat-damping">35%</span>
              </div>
              <input type="range" id="slider-impact-repeat-damping" min="0" max="100" value="35">
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Mono Test</span>
                <span id="val-mono-state">OFF</span>
              </div>
              <button id="btn-mono-toggle" class="compact-button">MONO OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="button-row cols-2">
                <button id="btn-clear" class="compact-button">RESET ALL</button>
                <button id="btn-fill" class="compact-button">FILL DOTS</button>
              </div>
            </div>
          </div>
          <div class="legend legend-spaced module-footer">
            <span class="legend-key legend-key-accent">Right Click</span>: Toggle Barrier (Strings)<br>
            <span class="legend-key legend-key-text">Left Click</span>: Toggle Dot (Hat + Dots)
          </div>
        </div>
      </div>
    `;
}

class UIRootView extends BaseView {
    mount() {
        this.root.innerHTML = appMarkup();
    }
}

class UIController {
    constructor(root, callbacks) {
        this.root = root;
        this.callbacks = callbacks;
        this.prevState = null;
        this.rootView = new UIRootView(root);
        this.rootView.mount();

        this.views = [
            new TransportView(root.querySelector("#transport-view"), callbacks),
            new LayoutView(root.querySelector("#layout-view"), callbacks),
            new MidiClockView(root.querySelector("#midi-clock-view"), callbacks),
            new ChannelsView(root.querySelector("#channels-view"), callbacks),
            new EmitterView(root.querySelector("#emitter-view-0"), 0, callbacks),
            new CanvasView(root.querySelector("#canvas-view"), callbacks),
            new EmitterView(root.querySelector("#emitter-view-1"), 1, callbacks),
            new ScaleView(root.querySelector("#scale-view"), callbacks),
            new NoteMappingView(root.querySelector("#note-mapping-view"), callbacks),
            new VelocityView(root.querySelector("#velocity-view"), callbacks),
            new ExpressionView(root.querySelector("#expression-view"), callbacks),
            new ToolsView(root.querySelector("#tools-view"), callbacks)
        ];
    }

    bind() {
        this.views.forEach((view) => view.bind());
    }

    render(state) {
        this.views.forEach((view) => {
            if (!view.shouldUpdate || view.shouldUpdate(state, this.prevState)) {
                view.render(state, this.prevState);
            }
        });
        this.prevState = cloneState(state);
    }

    get canvas() {
        const canvasView = this.views.find((view) => view instanceof CanvasView);
        return canvasView ? canvasView.canvas : null;
    }
}

export function createUI(root, callbacks) {
    return new UIController(root, callbacks);
}
