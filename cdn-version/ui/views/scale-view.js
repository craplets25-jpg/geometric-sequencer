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
              <div class="label-row"><span>Octave Offset</span><span id="val-str-octave">0 oct</span></div>
              <input type="range" id="str-octave" min="-3" max="3" step="1" value="0">
            </div>
            <div class="module-section control-group compact-last">
              <div class="label-row"><span>Direction Map</span></div>
              <div class="control-grid cols-2">
                ${StepperControl("note-dr", "↘ DR", 0)}
                ${StepperControl("note-dl", "↙ DL", 2)}
                ${StepperControl("note-ur", "↗ UR", 4)}
                ${StepperControl("note-ul", "↖ UL", 6)}
              </div>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            scaleLabel: root.querySelector("#val-scale"),
            octaveLabel: root.querySelector("#val-str-octave"),
            octave: root.querySelector("#str-octave"),
            min: root.querySelector("#btn-scale-min"),
            maj: root.querySelector("#btn-scale-maj"),
            pen: root.querySelector("#btn-scale-pen"),
            dr: root.querySelector("#val-note-dr"),
            dl: root.querySelector("#val-note-dl"),
            ur: root.querySelector("#val-note-ur"),
            ul: root.querySelector("#val-note-ul")
        };
    }

    bind() {
        this.refs.min.addEventListener("click", () => this.actions.onScaleType("minor"));
        this.refs.maj.addEventListener("click", () => this.actions.onScaleType("major"));
        this.refs.pen.addEventListener("click", () => this.actions.onScaleType("pentatonic"));
        this.refs.octave.addEventListener("input", (event) => this.actions.onOctaveChange(event.target.value));

        [["note-dr", 0], ["note-dl", 1], ["note-ur", 2], ["note-ul", 3]].forEach(([id, index]) => {
            this.root.querySelector(`#${id}-inc`).addEventListener("click", () => this.actions.onDirectionMap(index, 1));
            this.root.querySelector(`#${id}-dec`).addEventListener("click", () => this.actions.onDirectionMap(index, -1));
        });
    }

    render(state) {
        this.refs.scaleLabel.textContent = state.scaleParams.scaleType.charAt(0).toUpperCase() + state.scaleParams.scaleType.slice(1);
        this.refs.octaveLabel.textContent = `${state.scaleParams.octaveOffset} oct`;
        this.refs.octave.value = String(state.scaleParams.octaveOffset);
        this.refs.dr.textContent = String(state.scaleParams.directionMap[0] || 0);
        this.refs.dl.textContent = String(state.scaleParams.directionMap[1] || 0);
        this.refs.ur.textContent = String(state.scaleParams.directionMap[2] || 0);
        this.refs.ul.textContent = String(state.scaleParams.directionMap[3] || 0);
        this.refs.min.classList.toggle("primary", state.scaleParams.scaleType === "minor");
        this.refs.maj.classList.toggle("primary", state.scaleParams.scaleType === "major");
        this.refs.pen.classList.toggle("primary", state.scaleParams.scaleType === "pentatonic");
    }
}
