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
            impactFreshnessWindowValue: this.query("#val-impact-freshness-window"),
            impactFreshnessWindowSlider: this.query("#slider-impact-freshness-window"),
            impactDotHardnessValue: this.query("#val-impact-dot-hardness"),
            impactDotHardnessSlider: this.query("#slider-impact-dot-hardness"),
            impactHatAttackBiasValue: this.query("#val-impact-hat-attack-bias"),
            impactHatAttackBiasSlider: this.query("#slider-impact-hat-attack-bias"),
            impactDotsBodyBiasValue: this.query("#val-impact-dots-body-bias"),
            impactDotsBodyBiasSlider: this.query("#slider-impact-dots-body-bias"),
            impactRepeatDampingValue: this.query("#val-impact-repeat-damping"),
            impactRepeatDampingSlider: this.query("#slider-impact-repeat-damping"),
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
        this.refs.impactFreshnessWindowSlider.addEventListener("input", (event) => {
            this.callbacks.onImpactDynamicsChange("freshnessWindow", readInt(event.target.value, 8));
        });
        this.refs.impactDotHardnessSlider.addEventListener("input", (event) => {
            this.callbacks.onImpactDynamicsChange("dotHardness", readInt(event.target.value, 60));
        });
        this.refs.impactHatAttackBiasSlider.addEventListener("input", (event) => {
            this.callbacks.onImpactDynamicsChange("hatAttackBias", readInt(event.target.value, 70));
        });
        this.refs.impactDotsBodyBiasSlider.addEventListener("input", (event) => {
            this.callbacks.onImpactDynamicsChange("dotsBodyBias", readInt(event.target.value, 70));
        });
        this.refs.impactRepeatDampingSlider.addEventListener("input", (event) => {
            this.callbacks.onImpactDynamicsChange("repeatDamping", readInt(event.target.value, 35));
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
            state.impactDynamics.freshnessWindow !== prevState.impactDynamics.freshnessWindow ||
            state.impactDynamics.dotHardness !== prevState.impactDynamics.dotHardness ||
            state.impactDynamics.hatAttackBias !== prevState.impactDynamics.hatAttackBias ||
            state.impactDynamics.dotsBodyBias !== prevState.impactDynamics.dotsBodyBias ||
            state.impactDynamics.repeatDamping !== prevState.impactDynamics.repeatDamping ||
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

        this.refs.impactFreshnessWindowValue.textContent = String(state.impactDynamics.freshnessWindow);
        this.refs.impactFreshnessWindowSlider.value = String(state.impactDynamics.freshnessWindow);
        this.refs.impactDotHardnessValue.textContent = `${state.impactDynamics.dotHardness}%`;
        this.refs.impactDotHardnessSlider.value = String(state.impactDynamics.dotHardness);
        this.refs.impactHatAttackBiasValue.textContent = `${state.impactDynamics.hatAttackBias}%`;
        this.refs.impactHatAttackBiasSlider.value = String(state.impactDynamics.hatAttackBias);
        this.refs.impactDotsBodyBiasValue.textContent = `${state.impactDynamics.dotsBodyBias}%`;
        this.refs.impactDotsBodyBiasSlider.value = String(state.impactDynamics.dotsBodyBias);
        this.refs.impactRepeatDampingValue.textContent = `${state.impactDynamics.repeatDamping}%`;
        this.refs.impactRepeatDampingSlider.value = String(state.impactDynamics.repeatDamping);

        this.refs.monoValue.textContent = state.midi.monophonic ? "ON" : "OFF";
        setToggleState(this.refs.monoButton, state.midi.monophonic, "MONO ON", "MONO OFF");
    }
}
