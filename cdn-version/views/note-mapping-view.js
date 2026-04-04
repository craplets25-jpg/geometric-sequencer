import { BaseView } from "./base-view.js";

export class NoteMappingView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            mapKick: this.query("#val-map-kick"),
            mapSnare: this.query("#val-map-snare"),
            mapHat: this.query("#val-map-hat")
        };
    }

    bind() {
        this.query("#map-kick-inc").addEventListener("click", () => this.callbacks.onNoteMapChange("kick", 1));
        this.query("#map-kick-dec").addEventListener("click", () => this.callbacks.onNoteMapChange("kick", -1));
        this.query("#map-snare-inc").addEventListener("click", () => this.callbacks.onNoteMapChange("snare", 1));
        this.query("#map-snare-dec").addEventListener("click", () => this.callbacks.onNoteMapChange("snare", -1));
        this.query("#map-hat-inc").addEventListener("click", () => this.callbacks.onNoteMapChange("hat", 1));
        this.query("#map-hat-dec").addEventListener("click", () => this.callbacks.onNoteMapChange("hat", -1));
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.midi.noteMap.kick !== prevState.midi.noteMap.kick ||
            state.midi.noteMap.snare !== prevState.midi.noteMap.snare ||
            state.midi.noteMap.hat !== prevState.midi.noteMap.hat;
    }

    render(state) {
        this.refs.mapKick.textContent = String(state.midi.noteMap.kick);
        this.refs.mapSnare.textContent = String(state.midi.noteMap.snare);
        this.refs.mapHat.textContent = String(state.midi.noteMap.hat);
    }
}
