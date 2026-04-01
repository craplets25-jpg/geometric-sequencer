import { EXPRESSION_CONTROLS, expressionValueToMidi } from "./expression-config.js";
import {
    MIDI_FAMILIES,
    ccCacheKey,
    clamp,
    durationFractionToMs,
    pickOldestVoice,
    pruneExpiredVoices,
    resolveDirectionalNote,
    resolveFamilyOutputId
} from "./midi-logic.js";
import { toneTimeToWebMidiTime } from "./midi-time-bridge.js";

const ALL_NOTES_OFF = 0x7b;

export class MidiOutputManager {
    constructor(state, commit) {
        this.state = state;
        this.commit = commit;
        this.selectedOutput = null;
        this.enabled = false;
        this.listenersBound = false;
        this.voiceSequence = 0;
        this.activeNotes = Object.fromEntries(MIDI_FAMILIES.map((family) => [family, []]));
        this.lastSentCCs = new Map();
        this.tickData = { time: 0, counts: {} };
    }

    enable() {
        if (this.enabled) {
            this.refreshDevices();
            return Promise.resolve();
        }

        return new Promise((resolve, reject) => {
            WebMidi.enable((err) => {
                if (err) {
                    reject(err);
                    return;
                }

                this.enabled = true;
                this.bindHotPlugListeners();
                this.refreshDevices();
                resolve();
            });
        });
    }

    bindHotPlugListeners() {
        if (this.listenersBound) return;
        this.listenersBound = true;
        WebMidi.addListener("connected", () => this.refreshDevices());
        WebMidi.addListener("disconnected", () => this.refreshDevices());
    }

    refreshDevices() {
        if (!this.enabled) return;

        this.state.midi.availableOutputs = WebMidi.outputs.map((output) => ({
            id: output.id,
            name: output.name || "Unknown Output"
        }));
        this.state.midi.availableInputs = WebMidi.inputs.map((input) => ({
            id: input.id,
            name: input.name || "Unknown Input"
        }));

        const availableOutputIds = new Set(this.state.midi.availableOutputs.map((output) => output.id));
        MIDI_FAMILIES.forEach((family) => {
            const overrideId = this.state.midi.outputOverrides?.[family] || null;
            if (overrideId && !availableOutputIds.has(overrideId)) {
                this.state.midi.outputOverrides[family] = null;
            }
        });

        const selectedId = this.state.midi.selectedOutputId;
        if (selectedId && availableOutputIds.has(selectedId)) {
            this.selectedOutput = WebMidi.getOutputById(selectedId);
        } else if (this.state.midi.availableOutputs.length > 0) {
            this.selectedOutput = WebMidi.getOutputById(this.state.midi.availableOutputs[0].id);
            this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
        } else {
            this.selectedOutput = null;
            this.state.midi.selectedOutputId = null;
        }

        if (
            this.state.midi.clock.receiveInputId &&
            !WebMidi.getInputById(this.state.midi.clock.receiveInputId)
        ) {
            this.state.midi.clock.receiveInputId = null;
        }

        if (
            this.state.midi.clock.receiveEnabled &&
            !this.state.midi.clock.receiveInputId &&
            this.state.midi.availableInputs.length > 0
        ) {
            this.state.midi.clock.receiveInputId = this.state.midi.availableInputs[0].id;
        }

        this.commit();
        this.sendConfiguredCCs(true);
    }

    selectOutput(outputId, shouldCommit = true) {
        this.selectedOutput = outputId ? WebMidi.getOutputById(outputId) : null;
        this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
        if (shouldCommit) {
            this.commit();
            this.sendConfiguredCCs(true);
        }
    }

    getSelectedOutput() {
        return this.selectedOutput;
    }

    getInputById(inputId) {
        return inputId ? WebMidi.getInputById(inputId) : null;
    }

    getOutputById(outputId) {
        return outputId ? WebMidi.getOutputById(outputId) : null;
    }

    getRoutedOutput(family) {
        const outputId = resolveFamilyOutputId(
            this.state.midi.selectedOutputId,
            this.state.midi.outputOverrides,
            family,
            this.state.midi.availableOutputs
        );
        return {
            outputId,
            output: this.getOutputById(outputId)
        };
    }

    getFamilyChannel(family) {
        return clamp(this.state.midi.channels?.[family] ?? 0, 0, 15);
    }

    clearActiveNotes() {
        MIDI_FAMILIES.forEach((family) => {
            (this.activeNotes[family] || []).forEach((voice) => {
                if (voice.timeoutId) {
                    clearTimeout(voice.timeoutId);
                }
            });
            this.activeNotes[family] = [];
        });
    }

    pruneActiveNotes(family) {
        const nowMs = performance.now();
        (this.activeNotes[family] || []).forEach((voice) => {
            if ((voice.endTimeMs || 0) <= nowMs && voice.timeoutId) {
                clearTimeout(voice.timeoutId);
            }
        });
        this.activeNotes[family] = pruneExpiredVoices(this.activeNotes[family], nowMs);
    }

    stopSpecificNote(output, noteNum, channel, timestamp = WebMidi.time) {
        if (!output || noteNum == null) return;

        if (typeof output.send === "function") {
            output.send([0x80 | clamp(channel, 0, 15), noteNum, 0], timestamp);
            return;
        }

        if (typeof output.stopNote === "function") {
            output.stopNote(noteNum, channel + 1, { time: timestamp });
        }
    }

    stopFamily(family) {
        const voices = this.activeNotes[family] || [];
        voices.forEach((voice) => {
            if (voice.timeoutId) {
                clearTimeout(voice.timeoutId);
            }
            const output = this.getOutputById(voice.outputId);
            this.stopSpecificNote(output, voice.noteNum, voice.channel, WebMidi.time);
        });
        this.activeNotes[family] = [];
    }

    stopAll() {
        if (!this.enabled) return;

        WebMidi.outputs.forEach((output) => {
            if (typeof output.sendAllNotesOff === "function") {
                output.sendAllNotesOff();
                return;
            }

            if (typeof output.stopNote === "function") {
                for (let channel = 1; channel <= 16; channel++) {
                    output.stopNote("all", channel);
                }
                return;
            }

            if (typeof output.send === "function") {
                for (let channel = 0; channel < 16; channel++) {
                    output.send([0xb0 | channel, ALL_NOTES_OFF, 0], WebMidi.time);
                }
            }
        });

        this.clearActiveNotes();
    }

    trigger(type, time, context = {}) {
        if (!this.enabled) return;

        if (this.state.midi.monophonic) {
            this.stopAll();
        }

        switch (type) {
            case "kick":
                this.playFamilyNote("kick", this.state.midi.noteMap.kick, context.baseVelocity, time);
                break;
            case "hat":
                this.playFamilyNote("hat", this.state.midi.noteMap.hat, context.baseVelocity, time);
                break;
            case "strings":
                this.playFamilyNote("strings", this.resolveStringNote(context), context.baseVelocity, time);
                break;
            case "dot":
                if (context.isMuted) return;
                this.playFamilyNote("hat", this.state.midi.noteMap.hat, context.baseVelocity, time);
                this.playFamilyNote("dots", this.resolveDotNote(context), context.baseVelocity, time);
                break;
        }
    }

    resolveScaleNotes(count, octaveOffset) {
        let notes = Tonal.Scale.get(`C3 ${this.state.scaleParams.scaleType}`).notes || [];
        if (!notes.length) {
            notes = Tonal.Scale.get("C3 minor").notes || ["C3", "D3", "Eb3", "F3", "G3", "Ab3", "Bb3"];
        }

        const midiNotes = notes.map((note) => Math.round(Tone.Frequency(note).toMidi()));
        const resolved = [];
        for (let i = 0; i < count; i++) {
            const scaleIndex = i % midiNotes.length;
            const octaveShift = Math.floor(i / midiNotes.length);
            resolved.push(midiNotes[scaleIndex] + (octaveShift * 12) + (octaveOffset * 12));
        }
        return resolved;
    }

    resolveStringNote(context) {
        const notes = this.resolveScaleNotes(8, this.state.scaleParams.stringOctaveOffset);
        return resolveDirectionalNote(
            notes,
            this.state.scaleParams.stringDirectionMap,
            context.dx,
            context.dy
        ) ?? 60;
    }

    resolveDotNote(context) {
        const notes = this.resolveScaleNotes(8, this.state.scaleParams.octaveOffset);
        return resolveDirectionalNote(
            notes,
            this.state.scaleParams.dotDirectionMap,
            context.dx,
            context.dy
        ) ?? 60;
    }

    playFamilyNote(family, noteNum, baseVelocity, time) {
        if (noteNum == null) return;

        const { output, outputId } = this.getRoutedOutput(family);
        if (!output || !outputId) return;

        const channel = this.getFamilyChannel(family);
        const limit = Math.max(1, Number(this.state.midi.polyphony?.[family] ?? 1));
        const velocitySetting = this.state.midi.velocities?.[family] ?? 90;

        const scaledVelocity = clamp(
            Math.round((baseVelocity || 100) * ((velocitySetting || 100) / 127)),
            1,
            127
        );

        this.pruneActiveNotes(family);

        while (this.activeNotes[family] && this.activeNotes[family].length >= limit) {
            const oldest = pickOldestVoice(this.activeNotes[family], limit);
            if (!oldest) break;

            if (oldest.timeoutId) {
                clearTimeout(oldest.timeoutId);
            }
            const stolenOutput = this.getOutputById(oldest.outputId);
            this.stopSpecificNote(stolenOutput, oldest.noteNum, oldest.channel, WebMidi.time);
            this.activeNotes[family] = this.activeNotes[family].filter((voice) => voice !== oldest);
        }

        const durationSpec = this.state.midi.durations?.[family] || { num: 1, den: 16 };
        const duration = durationFractionToMs(this.state.bpm, durationSpec.num, durationSpec.den);
        const delayMs = Math.max(0, (time - Tone.immediate()) * 1000);
        const when = toneTimeToWebMidiTime(time);

        output.playNote(noteNum, channel + 1, {
            time: when,
            duration,
            velocity: clamp(scaledVelocity / 127, 0.01, 1)
        });

        const voice = {
            noteNum,
            channel,
            outputId,
            sequence: ++this.voiceSequence,
            endTimeMs: performance.now() + delayMs + duration
        };

        voice.timeoutId = setTimeout(() => {
            this.activeNotes[family] = this.activeNotes[family].filter((trackedVoice) => trackedVoice !== voice);
        }, Math.max(0, delayMs + duration + 5));

        this.activeNotes[family].push(voice);
    }

    sendControlChange(output, controller, value, channel) {
        if (!output || controller == null || value == null) return;

        if (typeof output.sendControlChange === "function") {
            output.sendControlChange(controller, value, channel + 1);
            return;
        }

        if (typeof output.send === "function") {
            output.send([0xb0 | clamp(channel, 0, 15), controller, value], WebMidi.time);
        }
    }

    sendConfiguredCCs(force = false) {
        if (!this.enabled) return;

        Object.entries(EXPRESSION_CONTROLS).forEach(([family, controls]) => {
            const { output, outputId } = this.getRoutedOutput(family);
            if (!output || !outputId) return;

            const channel = this.getFamilyChannel(family);
            Object.keys(controls).forEach((parameter) => {
                const controller = this.state.midi.ccAssignments?.[family]?.[parameter];
                if (controller == null || controller === "") return;

                const midiValue = expressionValueToMidi(
                    family,
                    parameter,
                    this.state.midi.ccValues?.[family]?.[parameter]
                );
                if (midiValue == null) return;

                const cacheKey = ccCacheKey(family, parameter, outputId, channel);
                if (!force && this.lastSentCCs.get(cacheKey) === midiValue) {
                    return;
                }

                this.sendControlChange(output, controller, midiValue, channel);
                this.lastSentCCs.set(cacheKey, midiValue);
            });
        });
    }
}
