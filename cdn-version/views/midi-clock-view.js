import { BaseView } from "./base-view.js";
import { readInt, setToggleState, syncSelectOptions, deviceListSignature } from "./helpers.js";

export class MidiClockView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            midiPortValue: this.query("#val-midi-port"),
            clockInputValue: this.query("#val-clock-input"),
            speedValue: this.query("#val-speed"),
            portSelect: this.query("#midi-port-select"),
            clockInputSelect: this.query("#midi-clock-input-select"),
            speedSlider: this.query("#slider-speed"),
            sendButton: this.query("#btn-clock-send"),
            recvButton: this.query("#btn-clock-recv"),
            inputGroup: this.query("#clock-input-group")
        };
    }

    bind() {
        this.refs.speedSlider.addEventListener("input", (event) => {
            this.callbacks.onBpmChange(readInt(event.target.value, 120));
        });

        this.refs.portSelect.addEventListener("change", async (event) => {
            await this.callbacks.onOutputChange(event.target.value || null);
        });

        this.refs.clockInputSelect.addEventListener("change", async (event) => {
            await this.callbacks.onClockInputChange(event.target.value || null);
        });

        this.refs.sendButton.addEventListener("click", () => {
            this.callbacks.onToggleClockSend();
        });

        this.refs.recvButton.addEventListener("click", () => {
            this.callbacks.onToggleClockReceive();
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.bpm !== prevState.bpm ||
            state.midi.selectedOutputId !== prevState.midi.selectedOutputId ||
            state.midi.clock.receiveInputId !== prevState.midi.clock.receiveInputId ||
            state.midi.clock.sendEnabled !== prevState.midi.clock.sendEnabled ||
            state.midi.clock.receiveEnabled !== prevState.midi.clock.receiveEnabled ||
            deviceListSignature(state.midi.availableOutputs) !== deviceListSignature(prevState.midi.availableOutputs) ||
            deviceListSignature(state.midi.availableInputs) !== deviceListSignature(prevState.midi.availableInputs);
    }

    render(state) {
        const selectedOutput = state.midi.availableOutputs.find((item) => item.id === state.midi.selectedOutputId);
        const selectedInput = state.midi.availableInputs.find((item) => item.id === state.midi.clock.receiveInputId);

        this.refs.midiPortValue.textContent = selectedOutput ? selectedOutput.name : "—";
        this.refs.clockInputValue.textContent = selectedInput ? selectedInput.name : "—";
        this.refs.speedValue.textContent = `${state.bpm} BPM`;
        this.refs.speedSlider.value = String(state.bpm);
        this.refs.speedSlider.disabled = state.midi.clock.receiveEnabled;
        this.refs.speedSlider.classList.toggle("is-disabled-visual", state.midi.clock.receiveEnabled);
        this.refs.inputGroup.classList.toggle("is-hidden", !state.midi.clock.receiveEnabled);

        syncSelectOptions(
            this.refs.portSelect,
            state.midi.availableOutputs,
            state.midi.selectedOutputId,
            "No MIDI outputs"
        );
        syncSelectOptions(
            this.refs.clockInputSelect,
            state.midi.availableInputs,
            state.midi.clock.receiveInputId,
            "No MIDI inputs"
        );

        setToggleState(this.refs.sendButton, state.midi.clock.sendEnabled, "ON", "OFF");
        setToggleState(this.refs.recvButton, state.midi.clock.receiveEnabled, "ON", "OFF");
    }
}
