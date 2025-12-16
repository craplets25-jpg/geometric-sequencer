import * as Tone from 'tone';
import { Scale } from 'tonal';

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;

    // CHANGED: Manual Voice Pool for Strings (since PolySynth doesn't support PluckSynth)
    private snarePool: Tone.PluckSynth[] = [];
    private snarePoolIndex: number = 0;

    private hatSynth: Tone.MetalSynth;
    private chordSynth: Tone.PolySynth;

    // Effects
    private reverb: Tone.Reverb;
    private limiter: Tone.Limiter;
    private delay: Tone.PingPongDelay;

    // State
    public isReady: boolean = false;

    // Music Theory State
    private currentScale: string[] = [];
    private rootNote: string = "C3";
    private scaleType: string = "minor";

    // Direction Mappings (Scale Degrees 0-indexed)
    public directionMap = [0, 2, 4, 6];

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();
        this.reverb = new Tone.Reverb({ decay: 2, wet: 0.3 }).connect(this.limiter);
        this.delay = new Tone.PingPongDelay("8n.", 0.2).connect(this.reverb);

        // Drums
        this.kickSynth = new Tone.MembraneSynth().connect(this.limiter);

        // 1. "String Theory" (Crosses) - Manual Polyphony
        // Create 4 voices for the string section
        for (let i = 0; i < 4; i++) {
            const s = new Tone.PluckSynth({
                attackNoise: 1,
                dampening: 4000,
                resonance: 0.7
            }).connect(this.reverb);
            s.volume.value = -5;
            this.snarePool.push(s);
        }

        // Hats (Metal)
        this.hatSynth = new Tone.MetalSynth({
            envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5
        }).connect(this.reverb);

        // 2. "Crystal Chimes" (Dots)
        // FMSynth IS Monophonic, so it works in PolySynth
        this.chordSynth = new Tone.PolySynth(Tone.FMSynth, {
            harmonicity: 3.5,
            modulationIndex: 10,
            oscillator: { type: "sine" },
            envelope: { attack: 0.01, decay: 0.5, sustain: 0.1, release: 2 },
            modulation: { type: "square" },
            modulationEnvelope: { attack: 0.05, decay: 0.2, sustain: 0.2, release: 0.5 }
        }).connect(this.delay);
        this.chordSynth.volume.value = -12;

        this.updateScale();
    }

    async init() {
        await Tone.start();
        this.isReady = true;
        console.log("Audio Engine Ready (Crystal & Strings Pool)");
    }

    setVolume(inst: 'kick' | 'snare' | 'hat' | 'synth', db: number) {
        if (inst === 'kick') this.kickSynth.volume.value = db;
        if (inst === 'snare') {
            this.snarePool.forEach(s => s.volume.value = db);
        }
        if (inst === 'hat') this.hatSynth.volume.value = db;
        if (inst === 'synth') this.chordSynth.volume.value = db;
    }

    updateScaleParam(root: string, type: string) {
        this.rootNote = root;
        this.scaleType = type;
        this.updateScale();
    }

    setDirectionNote(dirIndex: number, degree: number) {
        this.directionMap[dirIndex] = degree;
    }

    private updateScale() {
        const s = Scale.get(`${this.rootNote} ${this.scaleType}`).notes;
        this.currentScale = s;
    }

    trigger(type: 'kick' | 'snare' | 'hat' | 'dot', timeOffset: number = 0, context?: { dx: number, dy: number, isMuted?: boolean }) {
        if (!this.isReady) return;
        const now = Tone.now() + timeOffset;

        switch (type) {
            case 'kick':
                this.kickSynth.triggerAttackRelease("C1", "8n", now);
                break;

            case 'snare': // Breaking the String
                const snapNotes = ["C2", "G2", "D3", "A2"];
                const rndSnap = snapNotes[Math.floor(Math.random() * snapNotes.length)];

                // Round-Robin Triggering
                const voice = this.snarePool[this.snarePoolIndex];
                voice.triggerAttack(rndSnap, now); // PluckSynth uses triggerAttack for key-on

                this.snarePoolIndex = (this.snarePoolIndex + 1) % this.snarePool.length;
                break;

            case 'hat':
            case 'dot':
                this.hatSynth.triggerAttackRelease("32n", now, 0.4 + Math.random() * 0.4);

                if (type === 'dot' && context && !context.isMuted) {
                    this.triggerSynth(context.dx, context.dy, now);
                }
                break;
        }
    }

    private triggerSynth(dx: number, dy: number, time: number) {
        let idx = 0;
        if (dx > 0 && dy > 0) idx = 0;
        else if (dx < 0 && dy > 0) idx = 1;
        else if (dx > 0 && dy < 0) idx = 2;
        else idx = 3;

        const degree = this.directionMap[idx] || 0;
        const noteName = this.currentScale[degree % this.currentScale.length];

        if (noteName) {
            this.chordSynth.triggerAttackRelease(noteName, "8n", time, 0.6 + Math.random() * 0.4);
        }
    }
}
