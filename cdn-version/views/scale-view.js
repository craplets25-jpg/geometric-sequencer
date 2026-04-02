import { BaseView } from "./base-view.js";
import { readInt } from "./helpers.js";

export class ScaleView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            scaleValue: this.query("#val-scale"),
            dotOctaveValue: this.query("#val-dot-octave"),
            dotOctaveSlider: this.query("#dot-octave"),
            stringOctaveValue: this.query("#val-string-octave"),
            stringOctaveSlider: this.query("#string-octave"),
            buttons: {
                minor: this.query("#btn-scale-min"),
                major: this.query("#btn-scale-maj"),
                pentatonic: this.query("#btn-scale-pen")
            },
            dotDirectionValues: {
                0: this.query("#val-dot-note-dr"),
                1: this.query("#val-dot-note-dl"),
                2: this.query("#val-dot-note-ur"),
                3: this.query("#val-dot-note-ul")
            },
            stringDirectionValues: {
                0: this.query("#val-string-note-dr"),
                1: this.query("#val-string-note-dl"),
                2: this.query("#val-string-note-ur"),
                3: this.query("#val-string-note-ul")
            }
        };
    }

    bind() {
        this.refs.buttons.minor.addEventListener("click", () => this.callbacks.onScaleTypeChange("minor"));
        this.refs.buttons.major.addEventListener("click", () => this.callbacks.onScaleTypeChange("major"));
        this.refs.buttons.pentatonic.addEventListener("click", () => this.callbacks.onScaleTypeChange("pentatonic"));

        this.refs.dotOctaveSlider.addEventListener("input", (event) => {
            this.callbacks.onOctaveOffsetChange("dots", readInt(event.target.value, 0));
        });
        this.refs.stringOctaveSlider.addEventListener("input", (event) => {
            this.callbacks.onOctaveOffsetChange("strings", readInt(event.target.value, 0));
        });

        [["dot-note-dr", 0], ["dot-note-dl", 1], ["dot-note-ur", 2], ["dot-note-ul", 3]].forEach(([id, index]) => {
            this.query(`#${id}-inc`).addEventListener("click", () => this.callbacks.onDirectionMapChange("dots", index, 1));
            this.query(`#${id}-dec`).addEventListener("click", () => this.callbacks.onDirectionMapChange("dots", index, -1));
        });

        [["string-note-dr", 0], ["string-note-dl", 1], ["string-note-ur", 2], ["string-note-ul", 3]].forEach(([id, index]) => {
            this.query(`#${id}-inc`).addEventListener("click", () => this.callbacks.onDirectionMapChange("strings", index, 1));
            this.query(`#${id}-dec`).addEventListener("click", () => this.callbacks.onDirectionMapChange("strings", index, -1));
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.scaleParams.scaleType !== prevState.scaleParams.scaleType ||
            state.scaleParams.octaveOffset !== prevState.scaleParams.octaveOffset ||
            state.scaleParams.stringOctaveOffset !== prevState.scaleParams.stringOctaveOffset ||
            state.scaleParams.dotDirectionMap.some((value, index) => value !== prevState.scaleParams.dotDirectionMap[index]) ||
            state.scaleParams.stringDirectionMap.some((value, index) => value !== prevState.scaleParams.stringDirectionMap[index]);
    }

    render(state) {
        this.refs.scaleValue.textContent = state.scaleParams.scaleType.charAt(0).toUpperCase() + state.scaleParams.scaleType.slice(1);
        this.refs.dotOctaveValue.textContent = `${state.scaleParams.octaveOffset} oct`;
        this.refs.dotOctaveSlider.value = String(state.scaleParams.octaveOffset);
        this.refs.stringOctaveValue.textContent = `${state.scaleParams.stringOctaveOffset} oct`;
        this.refs.stringOctaveSlider.value = String(state.scaleParams.stringOctaveOffset);

        [0, 1, 2, 3].forEach((index) => {
            this.refs.dotDirectionValues[index].textContent = String(state.scaleParams.dotDirectionMap[index] || 0);
            this.refs.stringDirectionValues[index].textContent = String(state.scaleParams.stringDirectionMap[index] || 0);
        });

        this.refs.buttons.minor.classList.toggle("primary", state.scaleParams.scaleType === "minor");
        this.refs.buttons.major.classList.toggle("primary", state.scaleParams.scaleType === "major");
        this.refs.buttons.pentatonic.classList.toggle("primary", state.scaleParams.scaleType === "pentatonic");
    }
}
