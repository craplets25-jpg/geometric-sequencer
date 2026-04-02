import { BaseView } from "./base-view.js";
import { readInt } from "./helpers.js";

export class LayoutView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            colsValue: this.query("#val-cols"),
            rowsValue: this.query("#val-rows"),
            offVValue: this.query("#val-offv"),
            offHValue: this.query("#val-offh"),
            colsSlider: this.query("#slider-cols"),
            rowsSlider: this.query("#slider-rows"),
            offVSlider: this.query("#slider-offv"),
            offHSlider: this.query("#slider-offh")
        };
    }

    bind() {
        const emitGridChange = () => {
            this.callbacks.onGridChange({
                cols: readInt(this.refs.colsSlider.value),
                rows: readInt(this.refs.rowsSlider.value),
                offV: readInt(this.refs.offVSlider.value),
                offH: readInt(this.refs.offHSlider.value)
            });
        };

        this.refs.colsSlider.addEventListener("input", emitGridChange);
        this.refs.rowsSlider.addEventListener("input", emitGridChange);
        this.refs.offVSlider.addEventListener("input", emitGridChange);
        this.refs.offHSlider.addEventListener("input", emitGridChange);
    }

    shouldUpdate(state, prevState) {
        return !prevState ||
            state.grid.cols !== prevState.grid.cols ||
            state.grid.rows !== prevState.grid.rows ||
            state.grid.offV !== prevState.grid.offV ||
            state.grid.offH !== prevState.grid.offH;
    }

    render(state) {
        this.refs.colsValue.textContent = String(state.grid.cols);
        this.refs.rowsValue.textContent = String(state.grid.rows);
        this.refs.offVValue.textContent = String(state.grid.offV);
        this.refs.offHValue.textContent = String(state.grid.offH);
        this.refs.colsSlider.value = String(state.grid.cols);
        this.refs.rowsSlider.value = String(state.grid.rows);
        this.refs.offVSlider.value = String(state.grid.offV);
        this.refs.offHSlider.value = String(state.grid.offH);
        this.refs.offVSlider.max = String(Math.max(1, Math.floor(state.grid.cols / 2) - 1));
        this.refs.offHSlider.max = String(Math.max(1, Math.floor(state.grid.rows / 2) - 1));
    }
}
