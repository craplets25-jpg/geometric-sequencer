function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function automaticNoteDurationMs(bpm) {
    const safeBpm = Math.max(20, bpm || 120);
    const oneEighthSeconds = 30 / safeBpm;
    return (oneEighthSeconds / 2) * 1000;
}

export class MidiOutputManager {
    constructor(state, commit) {
        this.state = state;
        this.commit = commit;
        this.selectedOutput = null;
        this.enabled = false;
        this.listenersBound = false;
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
    }

    selectOutput(outputId, shouldCommit = true) {
        this.selectedOutput = outputId ? WebMidi.getOutputById(outputId) : null;
        this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
        if (shouldCommit) this.commit();
    }

    getSelectedOutput() {
        return this.selectedOutput;
    }

    getInputById(inputId) {
        return inputId ? WebMidi.getInputById(inputId) : null;
    }

    stopAll() {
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

    trigger(type, time, context = {}) {
        if (!this.selectedOutput || !this.enabled) return;

        const state = this.state;
        if (state.midi.monophonic) {
            this.stopAll();
        }

        switch (type) {
            case "kick":
                this.playNote(
                    state.midi.noteMap.kick,
                    state.midi.channels.kick,
                    context.baseVelocity,
                    state.midi.velocities.kick,
                    time
                );
                break;
            case "hat":
                this.playNote(
                    state.midi.noteMap.hat,
                    state.midi.channels.hat,
                    context.baseVelocity,
                    state.midi.velocities.hat,
                    time
                );
                break;
            case "strings":
                this.playNote(
                    this.resolveStringNote(context),
                    state.midi.channels.strings,
                    context.baseVelocity,
                    state.midi.velocities.strings,
                    time
                );
                break;
            case "dot":
                if (context.isMuted) return;
                this.playNote(
                    state.midi.noteMap.hat,
                    state.midi.channels.hat,
                    context.baseVelocity,
                    state.midi.velocities.hat,
                    time
                );
                this.playNote(
                    this.resolveDotNote(context),
                    state.midi.channels.dots,
                    context.baseVelocity,
                    state.midi.velocities.dots,
                    time
                );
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

    resolveDirectionIndex(dx, dy) {
        if (dx > 0 && dy > 0) return 0;
        if (dx < 0 && dy > 0) return 1;
        if (dx > 0 && dy < 0) return 2;
        return 3;
    }

    resolveStringNote(context) {
        const notes = this.resolveScaleNotes(32, this.state.scaleParams.octaveOffset);
        return notes[context.noteMode || 0] || notes[0] || 60;
    }

    resolveDotNote(context) {
        const scaleNotes = this.resolveScaleNotes(8, this.state.scaleParams.octaveOffset);
        const directionIndex = this.resolveDirectionIndex(context.dx, context.dy);
        const degree = this.state.scaleParams.directionMap[directionIndex] || 0;
        return scaleNotes[degree] || scaleNotes[0] || 60;
    }

    playNote(noteNum, channel, baseVelocity, velocitySetting, time) {
        if (!this.selectedOutput || noteNum == null) return;

        const scaledVelocity = clamp(
            Math.round((baseVelocity || 100) * ((velocitySetting || 100) / 127)),
            1,
            127
        );
        const delay = (time - Tone.now()) * 1000;
        const when = delay > 0 ? `+${delay}` : WebMidi.time;
        const duration = automaticNoteDurationMs(this.state.bpm);

        this.selectedOutput.playNote(noteNum, channel + 1, {
            time: when,
            duration,
            velocity: clamp(scaledVelocity / 127, 0.01, 1)
        });
    }
}
