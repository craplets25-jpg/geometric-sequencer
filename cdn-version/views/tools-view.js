import { BaseView } from "./base-view.js";
import { quantizedLabel, setToggleState } from "./helpers.js";

export class ToolsView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            regrowthDisplay: this.query("#val-regrowth-display"),
            regrowthGrid: this.query("#val-regrowth-grid"),
            regrowthNum: this.query("#val-regrowth-num"),
            regrowthDen: this.query("#val-regrowth-den"),
            regrowthButton: this.query("#btn-regrowth-toggle"),
            lifetimeCapDisplay: this.query("#val-lifetime-cap-display"),
            lifetimeCapGrid: this.query("#val-lifetime-cap-grid"),
            lifetimeCapNum: this.query("#val-lifetime-cap-num"),
            lifetimeCapDen: this.query("#val-lifetime-cap-den"),
            crossesLosslessValue: this.query("#val-crosses-lossless-state"),
            crossesLosslessButton: this.query("#btn-crosses-lossless"),
            monoValue: this.query("#val-mono-state"),
            monoButton: this.query("#btn-mono-toggle"),
            clearButton: this.query("#btn-clear"),
            fillButton: this.query("#btn-fill")
        };
    }

    bind() {
        this.query("#regrowth-num-inc").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthNum", 1));
        this.query("#regrowth-num-dec").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthNum", -1));
        this.query("#regrowth-den-inc").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthDen", 1));
        this.query("#regrowth-den-dec").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthDen", -1));
        this.refs.regrowthButton.addEventListener("click", () => this.callbacks.onToggleRegrowth());
        this.query("#lifetime-cap-num-inc").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapNum", 1));
        this.query("#lifetime-cap-num-dec").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapNum", -1));
        this.query("#lifetime-cap-den-inc").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapDen", 1));
        this.query("#lifetime-cap-den-dec").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapDen", -1));
        this.refs.crossesLosslessButton.addEventListener("click", () => this.callbacks.onToggleCrossesLossless());
        this.refs.monoButton.addEventListener("click", () => this.callbacks.onToggleMono());
        this.refs.clearButton.addEventListener("click", () => this.callbacks.onClear());
        this.refs.fillButton.addEventListener("click", () => this.callbacks.onFill());
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.regrowthNum !== prevState.regrowthNum ||
            state.regrowthDen !== prevState.regrowthDen ||
            state.lifetimeCapNum !== prevState.lifetimeCapNum ||
            state.lifetimeCapDen !== prevState.lifetimeCapDen ||
            state.crossesLossless !== prevState.crossesLossless ||
            state.midi.monophonic !== prevState.midi.monophonic;
    }

    render(state) {
        this.refs.regrowthNum.textContent = String(state.regrowthNum);
        this.refs.regrowthDen.textContent = String(state.regrowthDen);
        this.refs.regrowthDisplay.textContent = state.regrowthNum > 0 ? `${state.regrowthNum} / ${state.regrowthDen}` : "OFF";
        this.refs.regrowthGrid.textContent = state.regrowthNum > 0 ? quantizedLabel(state.regrowthNum, state.regrowthDen) : "";
        this.refs.regrowthGrid.classList.toggle("is-hidden", state.regrowthNum <= 0);
        setToggleState(this.refs.regrowthButton, state.regrowthNum > 0, "REGROWTH ON", "REGROWTH OFF");

        this.refs.lifetimeCapNum.textContent = String(state.lifetimeCapNum);
        this.refs.lifetimeCapDen.textContent = String(state.lifetimeCapDen);
        this.refs.lifetimeCapDisplay.textContent = `${state.lifetimeCapNum} / ${state.lifetimeCapDen}`;
        this.refs.lifetimeCapGrid.textContent = quantizedLabel(state.lifetimeCapNum, state.lifetimeCapDen);

        this.refs.crossesLosslessValue.textContent = state.crossesLossless ? "ON" : "OFF";
        setToggleState(this.refs.crossesLosslessButton, state.crossesLossless, "LOSSLESS ON", "LOSSLESS OFF");

        this.refs.monoValue.textContent = state.midi.monophonic ? "ON" : "OFF";
        setToggleState(this.refs.monoButton, state.midi.monophonic, "MONO ON", "MONO OFF");
    }
}
