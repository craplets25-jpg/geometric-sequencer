import * as Tone from 'tone';

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;
    private snareSynth: Tone.NoiseSynth;
    private hatSynth: Tone.PolySynth;
    private reverb: Tone.Reverb;
    private limiter: Tone.Limiter;
    private isReady: boolean = false;

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();

        this.reverb = new Tone.Reverb({
            decay: 2.0,
            preDelay: 0.01,
            wet: 0.15
        }).connect(this.limiter);

        // Kick logic
        this.kickSynth = new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 6,
            oscillator: { type: 'sine' },
            envelope: { attack: 0.001, decay: 0.4, sustain: 0.01, release: 1.4 },
            volume: -6
        }).connect(this.limiter);

        // Snare logic
        this.snareSynth = new Tone.NoiseSynth({
            noise: { type: 'white' },
            envelope: { attack: 0.005, decay: 0.2, sustain: 0 },
            volume: -8
        }).connect(this.reverb);

        // Highs (Dots) logic
        this.hatSynth = new Tone.PolySynth(Tone.MetalSynth, {
            frequency: 200,
            envelope: { attack: 0.001, decay: 0.05, release: 0.05 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5,
            volume: -12
        }).connect(this.reverb);
    }

    async init() {
        if (this.isReady) return;
        await Tone.start();
        this.isReady = true;
        console.log("Audio Engine Ready");
    }

    trigger(type: 'kick' | 'snare' | 'hat') {
        if (!this.isReady) return;

        const now = Tone.now();

        switch (type) {
            case 'kick':
                this.kickSynth.triggerAttackRelease("C1", "8n", now);
                break;
            case 'snare':
                this.snareSynth.triggerAttackRelease("8n", now);
                break;
            case 'hat':
                // Randomize slightly for organic feel
                const notes = ["C6", "D6", "E6", "G6"];
                const note = notes[Math.floor(Math.random() * notes.length)];
                this.hatSynth.triggerAttackRelease(note, "32n", now);
                break;
        }

        // FUTURE: Dispatch MIDI event here
        // window.dispatchEvent(new CustomEvent('midi-note', { detail: { type } }));
    }

    setVolume(type: 'kick' | 'snare' | 'hat', db: number) {
        if (!this.isReady) return;
        switch (type) {
            case 'kick': this.kickSynth.volume.value = db; break;
            case 'snare': this.snareSynth.volume.value = db; break;
            case 'hat': this.hatSynth.volume.value = db; break;
        }
    }

    setReverb(wet: number) {
        if (this.isReady) this.reverb.wet.value = wet;
    }
}
