export const state = {
    powered: false,
    playing: false,
    waitingForExternalClock: false,
    bpm: 120,
    grid: { cols: 24, rows: 16, offV: 4, offH: 2 },
    emitters: [
        { x: 2, y: 2, dx: 1, dy: 1, spawnNum: 1, spawnDen: 2, decayRate: 0.02 },
        { x: 21, y: 13, dx: -1, dy: -1, spawnNum: 1, spawnDen: 2, decayRate: 0.02 }
    ],
    midi: {
        selectedOutputId: null,
        availableOutputs: [],
        availableInputs: [],
        monophonic: false,
        outputOverrides: {
            kick: null,
            hat: null,
            strings: null,
            dots: null
        },
        channels: { kick: 9, hat: 9, strings: 0, dots: 1 },
        velocities: { kick: 100, hat: 70, strings: 90, dots: 90 },
        durations: {
            kick: { num: 1, den: 8 },
            hat: { num: 1, den: 16 },
            strings: { num: 1, den: 16 },
            dots: { num: 1, den: 16 }
        },
        polyphony: { kick: 4, hat: 8, strings: 8, dots: 16 },
        ccAssignments: {
            strings: { resonance: null, dampening: null, pluck: null },
            dots: { attack: null, decay: null }
        },
        ccValues: {
            strings: { resonance: 96, dampening: 64, pluck: 100 },
            dots: { attack: 20, decay: 80 }
        },
        noteMap: { kick: 36, hat: 42 },
        clock: {
            sendEnabled: false,
            receiveEnabled: false,
            receiveInputId: null
        }
    },
    scaleParams: {
        scaleType: "minor",
        octaveOffset: 0,
        dotDirectionMap: [0, 2, 4, 6],
        stringDirectionMap: [0, 2, 4, 6],
        stringOctaveOffset: 0
    },
    muteGap: 0,
    permanentCrosses: true,
    regrowthNum: 0,
    regrowthDen: 4,
    crossesLossless: false,
    lifetimeCapNum: 4,
    lifetimeCapDen: 4
};

const listeners = new Set();

export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function commit() {
    for (const listener of listeners) {
        listener(state);
    }
}

export function update(mutator) {
    mutator(state);
    commit();
}

export function setAtPath(path, value) {
    const parts = path.split(".");
    let target = state;
    for (let i = 0; i < parts.length - 1; i++) {
        target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;
    commit();
}
