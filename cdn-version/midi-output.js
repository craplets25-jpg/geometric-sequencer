import {
    durationFractionToMs,
    pickOldestActiveVoice,
    resolveDirectionSlot,
    resolveFamilyOutputId,
    shouldSendCC
} from "./logic.js";

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

const FAMILIES = ["kick", "hat", "strings", "dots"];

export class MidiOutputManager {
    constructor(state, commit) {
        this.state = state;
        this.commit = commit;
        this.selectedOutput = null;
        this.enabled = false;
        this.listenersBound = false;
        this.activeVoices = Object.fromEntries(FAMILIES.map((family) => [family, []]));
        this.ccLastSent = new Map();
        this.voiceCounter = 0;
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
                this.resendAllAssignedCC();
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

        const selectedId = this.state.midi.selectedOutputId;
        if (selectedId) {
            this.selectOutput(selectedId, false);
        } else if (this.state.midi.availableOutputs.length > 0) {
            this.selectOutput(this.state.midi.availableOutputs[0].id, false);
            this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
        } else {
            this.selectedOutput = null;
            this.state.midi.selectedOutputId = null;
        }

        FAMILIES.forEach((family) => {
            const overrideId = this.state.midi.outputOverrides[family];
            if (overrideId && !WebMidi.getOutputById(overrideId)) {
                this.state.midi.outputOverrides[family] = null;
                this.clearFamilyCCCache(family);
            }
        });

        if (this.state.midi.clock.receiveInputId && !WebMidi.getInputById(this.state.midi.clock.receiveInputId)) {
            this.state.midi.clock.receiveInputId = null;
        }

        if (this.state.midi.clock.receiveEnabled && !this.state.midi.clock.receiveInputId && this.state.midi.availableInputs.length > 0) {
            this.state.midi.clock.receiveInputId = this.state.midi.availableInputs[0].id;
        }

        this.resendAllAssignedCC();
        this.commit();
    }

    selectOutput(outputId, shouldCommit = true) {
        this.selectedOutput = outputId ? WebMidi.getOutputById(outputId) : null;
        this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
        this.ccLastSent.clear();
        this.resendAllAssignedCC();
        if (shouldCommit) this.commit();
    }

    setFamilyOutputOverride(family, outputId) {
        this.state.midi.outputOverrides[family] = outputId || null;
        this.clearFamilyCCCache(family);
        this.resendFamilyAssignedCC(family);
        this.commit();
    }

    getSelectedOutput() {
        return this.selectedOutput;
    }

    getInputById(inputId) {
        return inputId ? WebMidi.getInputById(inputId) : null;
    }

    getOutputForFamily(family) {
        if (!this.enabled) return null;
        const outputId = resolveFamilyOutputId(this.state.midi.selectedOutputId, this.state.midi.outputOverrides[family]);
        return outputId ? WebMidi.getOutputById(outputId) : null;
    }

    isFamilyRoutable(family) {
        return Boolean(this.getOutputForFamily(family));
    }

    stopAll() {
        FAMILIES.forEach((family) => {
            this.activeVoices[family].forEach((voice) => {
                clearTimeout(voice.timeoutId);
                this.stopSpecificVoice(voice);
            });
            this.activeVoices[family] = [];
        });

        if (!this.selectedOutput) return;
        if (typeof this.selectedOutput.sendAllNotesOff === "function") {
            this.selectedOutput.sendAllNotesOff();
            return;
        }

        if (typeof this.selectedOutput.stopNote === "function") {
            for (let channel = 1; channel <= 16; channel++) {
                this.selectedOutput.stopNote("all", channel);
            }
        }
    }

    stopSpecificVoice(voice) {
        if (!voice || !voice.output || typeof voice.output.stopNote !== "function") return;
        voice.output.stopNote(voice.noteNum, voice.channel + 1, {
            time: WebMidi.time
        });
    }

    trigger(type, time, context = {}) {
        if (!this.enabled) return;

        const state = this.state;
        if (state.midi.monophonic) {
            this.stopAll();
        }

        if (type === "kick") {
            this.playFamilyNote("kick", state.midi.noteMap.kick, context.baseVelocity, time);
            return;
        }

        if (type === "hat") {
            this.playFamilyNote("hat", state.midi.noteMap.hat, context.baseVelocity, time);
            return;
        }

        if (type === "strings") {
            const note = this.resolveDirectionalNote(
                state.scaleParams.stringDirectionMap,
                state.scaleParams.stringOctaveOffset,
                context.dx,
                context.dy
            );
            this.playFamilyNote("strings", note, context.baseVelocity, time);
            return;
        }

        if (type === "dot") {
            if (context.isMuted) return;
            this.playFamilyNote("hat", state.midi.noteMap.hat, context.baseVelocity, time);
            const note = this.resolveDirectionalNote(
                state.scaleParams.dotDirectionMap,
                state.scaleParams.octaveOffset,
                context.dx,
                context.dy
            );
            this.playFamilyNote("dots", note, context.baseVelocity, time);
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

    resolveDirectionalNote(directionMap, octaveOffset, dx, dy) {
        const scaleNotes = this.resolveScaleNotes(8, octaveOffset);
        const directionIndex = resolveDirectionSlot(dx, dy);
        const degree = directionMap[directionIndex] || 0;
        return scaleNotes[degree] || scaleNotes[0] || 60;
    }

    resolveDurationMs(family) {
        const duration = this.state.midi.durations[family];
        return durationFractionToMs(duration.num, duration.den, this.state.bpm);
    }

    playFamilyNote(family, noteNum, baseVelocity, time) {
        const output = this.getOutputForFamily(family);
        if (!output || noteNum == null) return;

        const channel = this.state.midi.channels[family];
        const velocitySetting = this.state.midi.velocities[family];
        const scaledVelocity = clamp(
            Math.round((baseVelocity || 100) * ((velocitySetting || 100) / 127)),
            1,
            127
        );
        const delay = (time - Tone.now()) * 1000;
        const when = delay > 0 ? `+${delay}` : WebMidi.time;
        const duration = this.resolveDurationMs(family);

        this.enforcePolyphony(family);

        output.playNote(noteNum, channel + 1, {
            time: when,
            duration,
            velocity: clamp(scaledVelocity / 127, 0.01, 1)
        });

        const voiceId = `${family}-${++this.voiceCounter}`;
        const timeoutId = setTimeout(() => {
            this.removeVoiceById(family, voiceId);
        }, duration + Math.max(0, delay) + 30);

        this.activeVoices[family].push({
            id: voiceId,
            noteNum,
            channel,
            output,
            startedAt: performance.now(),
            timeoutId
        });
    }

    enforcePolyphony(family) {
        if (this.state.midi.monophonic) {
            this.stopAll();
            return;
        }

        const maxVoices = clamp(this.state.midi.polyphony[family] || 1, 1, 64);
        const voices = this.activeVoices[family];
        if (voices.length < maxVoices) return;

        const oldest = pickOldestActiveVoice(voices);
        if (!oldest) return;

        clearTimeout(oldest.timeoutId);
        this.stopSpecificVoice(oldest);
        this.activeVoices[family] = voices.filter((voice) => voice.id !== oldest.id);
    }

    removeVoiceById(family, voiceId) {
        const voices = this.activeVoices[family];
        this.activeVoices[family] = voices.filter((voice) => voice.id !== voiceId);
    }

    ccTargets() {
        return [
            ["strings", "resonance"],
            ["strings", "dampening"],
            ["strings", "pluck"],
            ["dots", "attack"],
            ["dots", "decay"]
        ];
    }

    sendAssignedCC(family, param) {
        const ccNumber = this.state.midi.ccAssignments[family][param];
        if (!Number.isInteger(ccNumber) || ccNumber < 0 || ccNumber > 127) return;

        const output = this.getOutputForFamily(family);
        if (!output || typeof output.sendControlChange !== "function") return;

        const channel = this.state.midi.channels[family] + 1;
        const value = clamp(this.state.midi.ccValues[family][param], 0, 127);
        const cacheKey = `${family}:${param}:${output.id}:${channel}`;
        if (!shouldSendCC(this.ccLastSent, cacheKey, value)) return;

        output.sendControlChange(ccNumber, value, channel, {
            time: WebMidi.time
        });
        this.ccLastSent.set(cacheKey, value);
    }

    resendFamilyAssignedCC(family) {
        this.ccTargets()
            .filter(([familyName]) => familyName === family)
            .forEach(([familyName, param]) => this.sendAssignedCC(familyName, param));
    }

    resendAllAssignedCC() {
        this.ccTargets().forEach(([family, param]) => this.sendAssignedCC(family, param));
    }

    clearFamilyCCCache(family) {
        Array.from(this.ccLastSent.keys())
            .filter((key) => key.startsWith(`${family}:`))
            .forEach((key) => this.ccLastSent.delete(key));
    }
}
