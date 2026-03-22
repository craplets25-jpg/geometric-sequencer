import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";

export class ScaleView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="scale">
          <h2>Scale</h2>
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
            <div class="module-section control-group">
              <div class="label-row"><span>Strings Octave</span><span id="val-string-octave">0 oct</span></div>
              <input type="range" id="string-octave" min="-3" max="3" step="1" value="0">
            </div>
            <div class="module-section control-group">
              <div class="label-row"><span>Dots Direction Map</span></div>
              <div class="control-grid cols-2">
                ${StepperControl("dot-note-dr", "↘ DR", 0)}
                ${StepperControl("dot-note-dl", "↙ DL", 2)}
                ${StepperControl("dot-note-ur", "↗ UR", 4)}
                ${StepperControl("dot-note-ul", "↖ UL", 6)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="label-row"><span>Strings Direction Map</span></div>
              <div class="control-grid cols-2">
                ${StepperControl("string-note-dr", "↘ DR", 0)}
                ${StepperControl("string-note-dl", "↙ DL", 2)}
                ${StepperControl("string-note-ur", "↗ UR", 4)}
                ${StepperControl("string-note-ul", "↖ UL", 6)}
              </div>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            scaleLabel: root.querySelector("#val-scale"),
            dotOctaveLabel: root.querySelector("#val-dot-octave"),
            dotOctave: root.querySelector("#dot-octave"),
            stringOctaveLabel: root.querySelector("#val-string-octave"),
            stringOctave: root.querySelector("#string-octave"),
            min: root.querySelector("#btn-scale-min"),
            maj: root.querySelector("#btn-scale-maj"),
            pen: root.querySelector("#btn-scale-pen")
        };

        this.mapKeys = ["dr", "dl", "ur", "ul"];
    }

    bind() {
        this.refs.min.addEventListener("click", () => this.actions.onScaleType("minor"));
        this.refs.maj.addEventListener("click", () => this.actions.onScaleType("major"));
        this.refs.pen.addEventListener("click", () => this.actions.onScaleType("pentatonic"));
        this.refs.dotOctave.addEventListener("input", (event) => this.actions.onDotOctaveChange(event.target.value));
        this.refs.stringOctave.addEventListener("input", (event) => this.actions.onStringOctaveChange(event.target.value));

        [["dot-note-dr", 0], ["dot-note-dl", 1], ["dot-note-ur", 2], ["dot-note-ul", 3]].forEach(([id, index]) => {
            this.root.querySelector(`#${id}-inc`).addEventListener("click", () => this.actions.onDotDirectionMap(index, 1));
            this.root.querySelector(`#${id}-dec`).addEventListener("click", () => this.actions.onDotDirectionMap(index, -1));
        });

        [["string-note-dr", 0], ["string-note-dl", 1], ["string-note-ur", 2], ["string-note-ul", 3]].forEach(([id, index]) => {
            this.root.querySelector(`#${id}-inc`).addEventListener("click", () => this.actions.onStringDirectionMap(index, 1));
            this.root.querySelector(`#${id}-dec`).addEventListener("click", () => this.actions.onStringDirectionMap(index, -1));
        });
    }

    render(state) {
        this.refs.scaleLabel.textContent = state.scaleParams.scaleType.charAt(0).toUpperCase() + state.scaleParams.scaleType.slice(1);
        this.refs.dotOctaveLabel.textContent = `${state.scaleParams.octaveOffset} oct`;
        this.refs.dotOctave.value = String(state.scaleParams.octaveOffset);
        this.refs.stringOctaveLabel.textContent = `${state.scaleParams.stringOctaveOffset} oct`;
        this.refs.stringOctave.value = String(state.scaleParams.stringOctaveOffset);

        this.mapKeys.forEach((key, index) => {
            this.root.querySelector(`#val-dot-note-${key}`).textContent = String(state.scaleParams.dotDirectionMap[index] || 0);
            this.root.querySelector(`#val-string-note-${key}`).textContent = String(state.scaleParams.stringDirectionMap[index] || 0);
        });

        this.refs.min.classList.toggle("primary", state.scaleParams.scaleType === "minor");
        this.refs.maj.classList.toggle("primary", state.scaleParams.scaleType === "major");
        this.refs.pen.classList.toggle("primary", state.scaleParams.scaleType === "pentatonic");
    }
}
