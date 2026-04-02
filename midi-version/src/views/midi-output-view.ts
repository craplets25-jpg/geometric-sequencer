import { View } from './base-view';
import { hub, GlobalState } from '../hub';
import * as Tone from 'tone';
import { Scale } from 'tonal';

// Constants from original midi-engine
const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL_CHANGE = 0xB0;
const ALL_NOTES_OFF = 0x7B; // 123
export class MidiOutputView extends View {
    private midiAccess: WebMidi.MIDIAccess | null = null;
    public outputs: WebMidi.MIDIOutput[] = [];
    public selectedOutput: WebMidi.MIDIOutput | null = null;
    private currentScaleNotes: number[] = [];


    constructor() {
        super(null as any); // Has no DOM element
        this.init();
    }

    private async init() {
        console.log('Initializing MIDI Output View...');
        try {
            this.midiAccess = await (navigator as any).requestMIDIAccess({ sysex: true });
            console.log('MIDI Access Granted');
            if (this.midiAccess) {
                this.midiAccess.addEventListener('statechange', (e: any) => {
                    console.log('MIDI State Change:', e.port.name, e.port.state);
                    this.refreshOutputs();
                });
            }
            this.refreshOutputs();
            this.updateScale(hub.state.scaleParams.scaleType);
        } catch (err) {
            console.error('Web MIDI not supported/allowed:', err);
            alert("Web MIDI API is not supported in this browser or access was denied.");
        }
    }

    private refreshOutputs() {
        if (!this.midiAccess) return;
        this.outputs = [];
        (this.midiAccess.outputs as any).forEach((output: any) => {
            this.outputs.push(output);
        });
        
        console.log('Found MIDI Outputs:', this.outputs.map(o => o.name));

        // Update the hub about available output names
        const portInfo = this.outputs.map((p, idx) => ({ id: idx, name: p.name ?? `Port ${idx}` }));
        hub.setDeep('midi.availablePorts', portInfo);
        
        // Restore selection if lost or pick first
        this.selectOutput(hub.state.midi.selectedPortId !== null ? hub.state.midi.selectedPortId : 0);
    }

    private selectOutput(idx: number, updateHub: boolean = true) {
        if (this.outputs.length === 0) {
            this.selectedOutput = null;
            if (updateHub) hub.setDeep('midi.selectedPortId', null);
            return;
        }
        this.selectedOutput = this.outputs[idx] ?? this.outputs[0];
        if (updateHub) hub.setDeep('midi.selectedPortId', idx);
    }

    private updateScale(type: string) {
        if (type === 'minor') {
            const root = Tone.Frequency("C3").toMidi();
            this.currentScaleNotes = [root, root+2, root+3, root+5, root+7, root+8, root+10];
        } else {
            const notes = Scale.get(`C3 ${type}`).notes;
            this.currentScaleNotes = notes.map(n => Tone.Frequency(n).toMidi());
        }
    }

    private resolveScaleNotes(count: number, octOff: number): number[] {
        let results: number[] = [];
        for (let i = 0; i < count; i++) {
            const scaleIndex = i % this.currentScaleNotes.length;
            const octaveShift = Math.floor(i / this.currentScaleNotes.length);
            results.push(this.currentScaleNotes[scaleIndex] + (octaveShift * 12) + (octOff * 12));
        }
        return results;
    }

    private resolveDirectionalNote(dx: number, dy: number, dirMap: number[]): number | null {
        let idx = 0;
        if (dx > 0 && dy > 0) idx = 0;
        else if (dx < 0 && dy > 0) idx = 1;
        else if (dx > 0 && dy < 0) idx = 2;
        else idx = 3;

        const degree = dirMap[idx] ?? 0;
        if (degree < 0 || degree >= this.currentScaleNotes.length) return null;
        return this.currentScaleNotes[degree];
    }

    private panic() {
        if (!this.selectedOutput) return;
        for (let ch = 0; ch < 16; ch++) {
            this.selectedOutput.send([CONTROL_CHANGE | ch, ALL_NOTES_OFF, 0]);
        }
    }

    public trigger(type: string, time: number, context: any) {
        if (!this.selectedOutput) return;

        let noteNum = 0;
        let velScale = 1;
        let channel = 0;
        const state = hub.state;
        const dur = state.midi.durationMs;
        const baseVel = context.baseVelocity || 100;
        
        // Accurate clock bridging
        const toneCurrentTime = Tone.context.currentTime;
        const perfNow = performance.now();
        const midiTimestamp = perfNow + (time - toneCurrentTime) * 1000;

        switch (type) {
            case 'kick':
                noteNum = 36;
                velScale = state.midi.velocities.kick / 127;
                channel = state.midi.channels.kick;
                break;
            case 'hat':
                noteNum = 42;
                velScale = state.midi.velocities.hat / 127;
                channel = state.midi.channels.hat;
                break;
            case 'strings':
                const notes = this.resolveScaleNotes(32, state.scaleParams.octaveOffset);
                noteNum = notes[context.noteMode] ?? notes[0];
                velScale = state.midi.velocities.strings / 127;
                channel = state.midi.channels.strings;
                break;
            case 'dots':
                const dirMode = context.noteMode as { dx: number, dy: number };
                noteNum = this.resolveDirectionalNote(dirMode.dx, dirMode.dy, state.scaleParams.directionMap) ?? 60;
                velScale = state.midi.velocities.dots / 127;
                channel = state.midi.channels.dots;
                break;
        }

        const vel = Math.max(1, Math.min(127, Math.round(baseVel * velScale)));
        this.selectedOutput.send([NOTE_ON | channel, noteNum, vel], midiTimestamp);
        this.selectedOutput.send([NOTE_OFF | channel, noteNum, 0], midiTimestamp + dur);
    }

    render(state: GlobalState, lastState: GlobalState) {
        if (!this.midiAccess) return this;

        // Sync Output Selection
        if (state.midi.selectedPortId !== lastState.midi.selectedPortId && state.midi.selectedPortId !== null) {
            this.selectOutput(state.midi.selectedPortId, false);
        }

        // Handle Scale Updates
        if (state.scaleParams.scaleType !== lastState.scaleParams.scaleType) {
            this.updateScale(state.scaleParams.scaleType);
        }

        // Handle Panic if stopped
        if (!state.playing && lastState.playing) {
            this.panic();
        }

        // Note: Collisions are now handled via direct trigger() calls from PhysicsEngine 
        // to ensure sub-frame timing precision.
        return this;
    }
}
