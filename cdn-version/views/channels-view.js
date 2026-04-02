import { BaseView } from "./base-view.js";
import { syncSelectOptions, deviceListSignature } from "./helpers.js";
import { MIDI_FAMILIES, resolveFamilyOutputId } from "../midi-logic.js";

export class ChannelsView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            defaultOutputValue: this.query("#val-default-output"),
            defaultOutputSelect: this.query("#midi-port-select"),
            families: Object.fromEntries(
                MIDI_FAMILIES.map((family) => [
                    family,
                    {
                        channelValue: this.query(`#val-ch-${family}`),
                        channelInc: this.query(`#ch-${family}-inc`),
                        channelDec: this.query(`#ch-${family}-dec`),
                        routeStatus: this.query(`#val-route-${family}`),
                        overrideSelect: this.query(`#route-${family}-select`)
                    }
                ])
            )
        };
    }

    bind() {
        this.refs.defaultOutputSelect.addEventListener("change", async (event) => {
            await this.callbacks.onOutputChange(event.target.value || null);
        });

        MIDI_FAMILIES.forEach((family) => {
            const refs = this.refs.families[family];
            refs.channelInc.addEventListener("click", () => this.callbacks.onChannelChange(family, 1));
            refs.channelDec.addEventListener("click", () => this.callbacks.onChannelChange(family, -1));
            refs.overrideSelect.addEventListener("change", () => {
                this.callbacks.onOutputOverrideChange(family, refs.overrideSelect.value || null);
            });
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;

        return state.midi.selectedOutputId !== prevState.midi.selectedOutputId ||
            deviceListSignature(state.midi.availableOutputs) !== deviceListSignature(prevState.midi.availableOutputs) ||
            MIDI_FAMILIES.some((family) =>
                state.midi.channels[family] !== prevState.midi.channels[family] ||
                state.midi.outputOverrides[family] !== prevState.midi.outputOverrides[family]
            );
    }

    render(state) {
        const defaultOutput = state.midi.availableOutputs.find((item) => item.id === state.midi.selectedOutputId);
        this.refs.defaultOutputValue.textContent = defaultOutput ? defaultOutput.name : "Unroutable";

        syncSelectOptions(
            this.refs.defaultOutputSelect,
            state.midi.availableOutputs,
            state.midi.selectedOutputId,
            "No MIDI outputs"
        );

        MIDI_FAMILIES.forEach((family) => {
            const refs = this.refs.families[family];
            refs.channelValue.textContent = String((state.midi.channels[family] || 0) + 1);

            syncSelectOptions(
                refs.overrideSelect,
                state.midi.availableOutputs,
                state.midi.outputOverrides[family],
                "No MIDI outputs",
                [{ id: "", name: "Use default output" }]
            );

            const effectiveOutputId = resolveFamilyOutputId(
                state.midi.selectedOutputId,
                state.midi.outputOverrides,
                family,
                state.midi.availableOutputs
            );
            const effectiveOutput = state.midi.availableOutputs.find((item) => item.id === effectiveOutputId);
            refs.routeStatus.textContent = effectiveOutput ? effectiveOutput.name : "Unroutable";
            refs.routeStatus.classList.toggle("is-unroutable", !effectiveOutput);
        });
    }
}
