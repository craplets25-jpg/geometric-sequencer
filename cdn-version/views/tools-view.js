import { BaseView } from "./base-view.js";
import { quantizedLabel, readInt, setToggleState } from "./helpers.js";

function birthDecaySliderValue(rate) {
    const maxBirthDecay = 0.05;
    if (rate <= 0) return 0;
    return Math.round((rate / maxBirthDecay) * 100);
}

export class ToolsView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            muteValue: this.query("#val-mute"),
            muteSlider: this.query("#slider-mute"),
            crossModeCopy: this.query("#val-cross-mode-copy"),
            crossButton: this.query("#btn-cross-mode"),
            regrowthDisplay: this.query("#val-regrowth-display"),
            regrowthGrid: this.query("#val-regrowth-grid"),
            regrowthNum: this.query("#val-regrowth-num"),
            regrowthDen: this.query("#val-regrowth-den"),
            regrowthButton: this.query("#btn-regrowth-toggle"),
            birthDecayValue: this.query("#val-birth-decay"),
            birthDecaySlider: this.query("#slider-birth-decay"),
            lifetimeCapDisplay: this.query("#val-lifetime-cap-display"),
            lifetimeCapGrid: this.query("#val-lifetime-cap-grid"),
            lifetimeCapNum: this.query("#val-lifetime-cap-num"),
            lifetimeCapDen: this.query("#val-lifetime-cap-den"),
            crossesLosslessValue: this.query("#val-crosses-lossless-state"),
            crossesLosslessButton: this.query("#btn-crosses-lossless"),
            decayCurveShapeValue: this.query("#val-decay-curve-shape"),
            decayCurveShapeSlider: this.query("#slider-decay-curve-shape"),
            monoValue: this.query("#val-mono-state"),
            monoButton: this.query("#btn-mono-toggle"),
            clearButton: this.query("#btn-clear"),
            fillButton: this.query("#btn-fill")
        };
    }

    bind() {
        this.refs.muteSlider.addEventListener("input", (event) => {
            this.callbacks.onMuteGapChange(readInt(event.target.value, 0));
        });
        this.refs.crossButton.addEventListener("click", () => this.callbacks.onToggleCrossMode());
        this.query("#regrowth-num-inc").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthNum", 1));
        this.query("#regrowth-num-dec").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthNum", -1));
        this.query("#regrowth-den-inc").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthDen", 1));
        this.query("#regrowth-den-dec").addEventListener("click", () => this.callbacks.onRegrowthChange("regrowthDen", -1));
        this.refs.regrowthButton.addEventListener("click", () => this.callbacks.onToggleRegrowth());
        this.refs.birthDecaySlider.addEventListener("input", (event) => {
            this.callbacks.onBirthDecayChange(readInt(event.target.value, 0));
        });
        this.query("#lifetime-cap-num-inc").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapNum", 1));
        this.query("#lifetime-cap-num-dec").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapNum", -1));
        this.query("#lifetime-cap-den-inc").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapDen", 1));
        this.query("#lifetime-cap-den-dec").addEventListener("click", () => this.callbacks.onLifetimeCapChange("lifetimeCapDen", -1));
        this.refs.crossesLosslessButton.addEventListener("click", () => this.callbacks.onToggleCrossesLossless());
        this.refs.decayCurveShapeSlider.addEventListener("input", (event) => {
            this.callbacks.onDecayCurveShapeChange(readInt(event.target.value, 0));
        });
        this.refs.monoButton.addEventListener("click", () => this.callbacks.onToggleMono());
        this.refs.clearButton.addEventListener("click", () => this.callbacks.onClear());
        this.refs.fillButton.addEventListener("click", () => this.callbacks.onFill());
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.muteGap !== prevState.muteGap ||
            state.permanentCrosses !== prevState.permanentCrosses ||
            state.regrowthNum !== prevState.regrowthNum ||
            state.regrowthDen !== prevState.regrowthDen ||
            state.birthDecayRate !== prevState.birthDecayRate ||
            state.lifetimeCapNum !== prevState.lifetimeCapNum ||
            state.lifetimeCapDen !== prevState.lifetimeCapDen ||
            state.crossesLossless !== prevState.crossesLossless ||
            state.decayCurveShape !== prevState.decayCurveShape ||
            state.midi.monophonic !== prevState.midi.monophonic;
    }

    render(state) {
        this.refs.muteValue.textContent = state.muteGap === 0 ? "OFF" : `Inset ${state.muteGap}`;
        this.refs.muteSlider.value = String(state.muteGap);
        this.refs.crossModeCopy.textContent = state.permanentCrosses ? "Hold barriers" : "Clear after hit";
        setToggleState(this.refs.crossButton, state.permanentCrosses, "STATIC ON", "STATIC OFF");

        this.refs.regrowthNum.textContent = String(state.regrowthNum);
        this.refs.regrowthDen.textContent = String(state.regrowthDen);
        this.refs.regrowthDisplay.textContent = state.regrowthNum > 0 ? `${state.regrowthNum} / ${state.regrowthDen}` : "OFF";
        this.refs.regrowthGrid.textContent = state.regrowthNum > 0 ? quantizedLabel(state.regrowthNum, state.regrowthDen) : "";
        this.refs.regrowthGrid.classList.toggle("is-hidden", state.regrowthNum <= 0);
        setToggleState(this.refs.regrowthButton, state.regrowthNum > 0, "REGROWTH ON", "REGROWTH OFF");

        this.refs.birthDecayValue.textContent = state.birthDecayRate > 0
            ? `${(state.birthDecayRate * 100).toFixed(1)}%/step`
            : "OFF";
        this.refs.birthDecaySlider.value = String(birthDecaySliderValue(state.birthDecayRate));

        this.refs.lifetimeCapNum.textContent = String(state.lifetimeCapNum);
        this.refs.lifetimeCapDen.textContent = String(state.lifetimeCapDen);
        this.refs.lifetimeCapDisplay.textContent = `${state.lifetimeCapNum} / ${state.lifetimeCapDen}`;
        this.refs.lifetimeCapGrid.textContent = quantizedLabel(state.lifetimeCapNum, state.lifetimeCapDen);

        this.refs.crossesLosslessValue.textContent = state.crossesLossless ? "ON" : "OFF";
        setToggleState(this.refs.crossesLosslessButton, state.crossesLossless, "LOSSLESS ON", "LOSSLESS OFF");

        this.refs.decayCurveShapeSlider.value = String(state.decayCurveShape);
        this.refs.decayCurveShapeValue.textContent = state.decayCurveShape === 0
            ? "Linear"
            : `Curved ${state.decayCurveShape}%`;

        this.refs.monoValue.textContent = state.midi.monophonic ? "ON" : "OFF";
        setToggleState(this.refs.monoButton, state.midi.monophonic, "MONO ON", "MONO OFF");
    }
}
