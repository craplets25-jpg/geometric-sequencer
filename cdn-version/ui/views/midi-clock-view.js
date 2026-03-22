import { BaseView } from "../base-view.js";
import { SelectRow, ToggleControl } from "../controls.js";
import { setToggleState, syncSelectOptions } from "../utils.js";

export class MidiClockView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="midi-clock">
          <h2>MIDI + Clock</h2>
          <div class="module-stack">
            <div class="module-section">
              <div class="control-grid cols-2">
                ${SelectRow("midi-port-select", "Output Port", "val-midi-port")}
                <div class="control-group control-span-all">
                  <div class="label-row"><span>Tempo</span><span id="val-speed">120 BPM</span></div>
                  <input type="range" id="slider-speed" min="20" max="240" step="1" value="120">
                </div>
                ${ToggleControl("btn-clock-send", "Send Clock")}
                ${ToggleControl("btn-clock-recv", "Receive Clock")}
                <div class="control-group control-span-all compact-last" id="clock-input-group">
                  <div class="label-row"><span>Clock Input</span><span id="val-clock-input">-</span></div>
                  <select id="midi-clock-input-select"></select>
                </div>
              </div>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            midiPortVal: root.querySelector("#val-midi-port"),
            clockInputVal: root.querySelector("#val-clock-input"),
            speedVal: root.querySelector("#val-speed"),
            speed: root.querySelector("#slider-speed"),
            send: root.querySelector("#btn-clock-send"),
            recv: root.querySelector("#btn-clock-recv"),
            midiPort: root.querySelector("#midi-port-select"),
            clockInput: root.querySelector("#midi-clock-input-select"),
            clockInputGroup: root.querySelector("#clock-input-group")
        };
    }

    bind() {
        this.refs.speed.addEventListener("input", (event) => this.actions.onTempoChange(event.target.value));
        this.refs.send.addEventListener("click", () => this.actions.onToggleClockSend());
        this.refs.recv.addEventListener("click", () => this.actions.onToggleClockReceive());
        this.refs.midiPort.addEventListener("change", (event) => this.actions.onMidiPortChange(event.target.value));
        this.refs.clockInput.addEventListener("change", (event) => this.actions.onClockInputChange(event.target.value));
    }

    render(state) {
        const selectedOutput = state.midi.availableOutputs.find((item) => item.id === state.midi.selectedOutputId);
        const selectedInput = state.midi.availableInputs.find((item) => item.id === state.midi.clock.receiveInputId);

        this.refs.midiPortVal.textContent = selectedOutput ? selectedOutput.name : "—";
        this.refs.clockInputVal.textContent = selectedInput ? selectedInput.name : "—";
        this.refs.speedVal.textContent = `${state.bpm} BPM`;
        this.refs.speed.value = String(state.bpm);

        syncSelectOptions(this.refs.midiPort, state.midi.availableOutputs, state.midi.selectedOutputId, "No MIDI outputs");
        syncSelectOptions(this.refs.clockInput, state.midi.availableInputs, state.midi.clock.receiveInputId, "No MIDI inputs");

        setToggleState(this.refs.send, state.midi.clock.sendEnabled, "ON", "OFF");
        setToggleState(this.refs.recv, state.midi.clock.receiveEnabled, "ON", "OFF");

        this.refs.speed.disabled = state.midi.clock.receiveEnabled;
        this.refs.speed.classList.toggle("is-disabled-visual", state.midi.clock.receiveEnabled);
        this.refs.clockInputGroup.classList.toggle("is-hidden", !state.midi.clock.receiveEnabled);
    }
}
