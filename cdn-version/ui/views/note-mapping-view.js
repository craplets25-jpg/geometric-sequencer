import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";
import { setToggleState } from "../utils.js";

export class NoteMappingView extends BaseView {
    static markup() {
        return `
        <div class="card module-card note-mapping-card span-3" data-view="note-mapping">
          <h2>Note Mapping</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="control-grid cols-2">
                ${StepperControl("map-kick", "KICK NOTE", 36)}
                ${StepperControl("map-hat", "HAT NOTE", 42)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Mute Mask</span>
                <span id="val-mute">OFF</span>
              </div>
              <div class="module-section-copy">Creates an inset silent border.</div>
              <input type="range" id="slider-mute" min="0" max="8" value="0">
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Static Crosses</span>
                <span id="val-cross-mode-copy">Hold barriers</span>
              </div>
              <button id="btn-cross-mode" class="compact-button">STATIC OFF</button>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            kick: root.querySelector("#val-map-kick"),
            hat: root.querySelector("#val-map-hat"),
            mute: root.querySelector("#val-mute"),
            muteSlider: root.querySelector("#slider-mute"),
            cross: root.querySelector("#btn-cross-mode")
        };
    }

    bind() {
        ["kick", "hat"].forEach((instrument) => {
            this.root.querySelector(`#map-${instrument}-inc`).addEventListener("click", () => this.actions.onNoteMapChange(instrument, 1));
            this.root.querySelector(`#map-${instrument}-dec`).addEventListener("click", () => this.actions.onNoteMapChange(instrument, -1));
        });
        this.refs.muteSlider.addEventListener("input", (event) => this.actions.onMuteGap(event.target.value));
        this.refs.cross.addEventListener("click", () => this.actions.onToggleCrossMode());
    }

    render(state) {
        this.refs.kick.textContent = String(state.midi.noteMap.kick);
        this.refs.hat.textContent = String(state.midi.noteMap.hat);
        this.refs.mute.textContent = state.muteGap === 0 ? "OFF" : `Inset ${state.muteGap}`;
        this.refs.muteSlider.value = String(state.muteGap);
        setToggleState(this.refs.cross, state.permanentCrosses, "STATIC ON", "STATIC OFF");
    }
}
