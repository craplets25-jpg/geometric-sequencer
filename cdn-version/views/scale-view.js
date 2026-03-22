import { BaseView } from "./base-view.js";
import { readInt } from "./helpers.js";

export class ScaleView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            scaleValue: this.query("#val-scale"),
            octaveValue: this.query("#val-str-octave"),
            octaveSlider: this.query("#str-octave"),
            buttons: {
                minor: this.query("#btn-scale-min"),
                major: this.query("#btn-scale-maj"),
                pentatonic: this.query("#btn-scale-pen")
            },
            directionValues: {
                0: this.query("#val-note-dr"),
                1: this.query("#val-note-dl"),
                2: this.query("#val-note-ur"),
                3: this.query("#val-note-ul")
            }
        };
    }

    bind() {
        this.refs.buttons.minor.addEventListener("click", () => this.callbacks.onScaleTypeChange("minor"));
        this.refs.buttons.major.addEventListener("click", () => this.callbacks.onScaleTypeChange("major"));
        this.refs.buttons.pentatonic.addEventListener("click", () => this.callbacks.onScaleTypeChange("pentatonic"));
        this.refs.octaveSlider.addEventListener("input", (event) => {
            this.callbacks.onOctaveOffsetChange(readInt(event.target.value, 0));
        });

        [["note-dr", 0], ["note-dl", 1], ["note-ur", 2], ["note-ul", 3]].forEach(([id, index]) => {
            this.query(`#${id}-inc`).addEventListener("click", () => this.callbacks.onDirectionMapChange(index, 1));
            this.query(`#${id}-dec`).addEventListener("click", () => this.callbacks.onDirectionMapChange(index, -1));
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.scaleParams.scaleType !== prevState.scaleParams.scaleType ||
            state.scaleParams.octaveOffset !== prevState.scaleParams.octaveOffset ||
            state.scaleParams.directionMap.some((value, index) => value !== prevState.scaleParams.directionMap[index]);
    }

    render(state) {
        this.refs.scaleValue.textContent = state.scaleParams.scaleType.charAt(0).toUpperCase() + state.scaleParams.scaleType.slice(1);
        this.refs.octaveValue.textContent = `${state.scaleParams.octaveOffset} oct`;
        this.refs.octaveSlider.value = String(state.scaleParams.octaveOffset);
        this.refs.directionValues[0].textContent = String(state.scaleParams.directionMap[0] || 0);
        this.refs.directionValues[1].textContent = String(state.scaleParams.directionMap[1] || 0);
        this.refs.directionValues[2].textContent = String(state.scaleParams.directionMap[2] || 0);
        this.refs.directionValues[3].textContent = String(state.scaleParams.directionMap[3] || 0);
        this.refs.buttons.minor.classList.toggle("primary", state.scaleParams.scaleType === "minor");
        this.refs.buttons.major.classList.toggle("primary", state.scaleParams.scaleType === "major");
        this.refs.buttons.pentatonic.classList.toggle("primary", state.scaleParams.scaleType === "pentatonic");
    }
}
