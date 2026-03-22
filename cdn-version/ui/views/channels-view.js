import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";
import { syncSelectOptions } from "../utils.js";

export class ChannelsView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="channels">
          <h2>Routing</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Default Output</span><span id="val-default-output">-</span></div>
              <select id="default-output-select"></select>
            </div>
            <div class="module-section">
              <div class="control-grid cols-1" id="family-routing-grid"></div>
            </div>
            <div class="module-section">
              <div class="control-grid cols-2">
                ${StepperControl("ch-kick", "KICK CH", 10)}
                ${StepperControl("ch-hat", "HAT CH", 10)}
                ${StepperControl("ch-strings", "STR CH", 1)}
                ${StepperControl("ch-dots", "DOT CH", 2)}
              </div>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.instruments = ["kick", "hat", "strings", "dots"];
        this.refs = {
            defaultOutput: root.querySelector("#default-output-select"),
            defaultOutputValue: root.querySelector("#val-default-output"),
            routingGrid: root.querySelector("#family-routing-grid"),
            channels: Object.fromEntries(this.instruments.map((inst) => [inst, root.querySelector(`#val-ch-${inst}`)]))
        };

        this.renderRoutingRows();
    }

    renderRoutingRows() {
        this.refs.routingGrid.innerHTML = this.instruments.map((family) => `
          <div class="control-group">
            <div class="label-row"><span>${family.toUpperCase()} Output</span><span id="val-route-${family}">Default</span></div>
            <select id="route-${family}-select"></select>
          </div>
        `).join("");

        this.refs.routeSelects = Object.fromEntries(
            this.instruments.map((family) => [family, this.root.querySelector(`#route-${family}-select`)])
        );
        this.refs.routeValues = Object.fromEntries(
            this.instruments.map((family) => [family, this.root.querySelector(`#val-route-${family}`)])
        );
    }

    bind() {
        this.refs.defaultOutput.addEventListener("change", (event) => this.actions.onDefaultOutputChange(event.target.value));

        this.instruments.forEach((instrument) => {
            this.root.querySelector(`#ch-${instrument}-inc`).addEventListener("click", () => this.actions.onChannelChange(instrument, 1));
            this.root.querySelector(`#ch-${instrument}-dec`).addEventListener("click", () => this.actions.onChannelChange(instrument, -1));
            this.refs.routeSelects[instrument].addEventListener("change", (event) => {
                this.actions.onFamilyOutputOverrideChange(instrument, event.target.value || null);
            });
        });
    }

    render(state) {
        const selectedOutput = state.midi.availableOutputs.find((item) => item.id === state.midi.selectedOutputId);
        this.refs.defaultOutputValue.textContent = selectedOutput ? selectedOutput.name : "UNROUTED";

        syncSelectOptions(this.refs.defaultOutput, state.midi.availableOutputs, state.midi.selectedOutputId, "No MIDI outputs");

        this.instruments.forEach((instrument) => {
            this.refs.channels[instrument].textContent = String((state.midi.channels[instrument] || 0) + 1);

            const items = [{ id: "", name: "Default Output" }, ...state.midi.availableOutputs];
            syncSelectOptions(this.refs.routeSelects[instrument], items, state.midi.outputOverrides[instrument] || "", "Default Output");

            const routedId = state.midi.outputOverrides[instrument] || state.midi.selectedOutputId;
            const routedPort = state.midi.availableOutputs.find((item) => item.id === routedId);
            this.refs.routeValues[instrument].textContent = routedPort ? routedPort.name : "UNROUTED";
        });
    }
}
