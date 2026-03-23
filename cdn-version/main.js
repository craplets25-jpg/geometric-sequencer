import { state, subscribe, update } from "./state.js";
import { PhysicsEngine } from "./physics.js";
import { CanvasRenderer } from "./canvas.js";
import { MidiOutputManager } from "./midi-output.js";
import { MidiClockReceiver, sendClockStop, sendClockTick } from "./midi-clock.js";
import { mountApp, readIntInput, renderUI } from "./ui.js";

const root = document.getElementById("app");
mountApp(root);

const canvas = document.getElementById("main-canvas");
const midi = new MidiOutputManager(state, handleMidiTopologyChange);
let loopId = null;
let clockReceiver = null;
let initializationPromise = null;

const engine = new PhysicsEngine(state, () => {
    render();
});

const renderer = new CanvasRenderer(canvas, engine, state);

function getLayoutMode() {
    if (window.matchMedia("(max-width: 479px)").matches) {
        return "mobile";
    }
    if (window.matchMedia("(orientation: landscape) and (max-height: 490px)").matches) {
        return "mobile-landscape";
    }
    if (window.matchMedia("(max-width: 991px)").matches) {
        return "tablet";
    }
    return "desktop";
}

function applyLayoutMode() {
    root.dataset.layout = getLayoutMode();
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function sliderToDecay(value) {
    const minDecay = 0.001;
    const maxDecay = 0.2;
    const t = clamp((value - 1) / 99, 0, 1);
    return maxDecay * Math.pow(minDecay / maxDecay, t);
}

function syncEngineFromState() {
    engine.resize(state.grid.cols, state.grid.rows);
    engine.setOffsets(state.grid.offV, state.grid.offH);
    engine.setMuteGap(state.muteGap);
    engine.setPermanentCrosses(state.permanentCrosses);
    engine.setRegrowth(state.regrowthNum, state.regrowthDen);

    state.emitters.forEach((emitter, index) => {
        engine.updateEmitter(index, emitter);
    });
}

function render() {
    renderUI(state, null, engine);
}

function resizeCanvas() {
    applyLayoutMode();
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const pixelRatio = window.devicePixelRatio || 1;
    const nextWidth = Math.max(1, Math.round(rect.width * pixelRatio));
    const nextHeight = Math.max(1, Math.round(rect.height * pixelRatio));

    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
    }
}

function drawLoop() {
    resizeCanvas();
    renderer.draw();
    requestAnimationFrame(drawLoop);
}

function setPlaying(nextPlaying) {
    update((draft) => {
        draft.playing = nextPlaying;
        if (!nextPlaying) {
            draft.waitingForExternalClock = false;
        }
    });
}

function stopInternalLoop() {
    if (loopId !== null) {
        Tone.Transport.clear(loopId);
        loopId = null;
    }
}

function runEngineStep(time) {
    const stepResult = engine.tick(time);
    stepResult.events.forEach((event) => {
        midi.trigger(event.type, event.time, event);
    });
    return stepResult;
}

function hasAttachedClockInput() {
    return Boolean(clockReceiver && clockReceiver.input);
}

function attachClockReceiver() {
    if (!clockReceiver) {
        clockReceiver = new MidiClockReceiver(
            () => runEngineStep(Tone.now()),
            () => {
                engine.pulseCount = 0;
                engine.resetTimingPhases();
                update((draft) => {
                    draft.playing = true;
                    draft.waitingForExternalClock = false;
                });
            },
            () => {
                midi.stopAll();
                update((draft) => {
                    draft.playing = false;
                    draft.waitingForExternalClock = false;
                });
            },
            (bpm) => {
                update((draft) => {
                    draft.bpm = bpm;
                });
                Tone.Transport.bpm.value = bpm;
            }
        );
    }

    const input = midi.getInputById(state.midi.clock.receiveInputId);
    if (input) {
        clockReceiver.attach(input);
        return true;
    }

    return false;
}

function detachClockReceiver() {
    if (clockReceiver) {
        clockReceiver.detach();
    }
}

function setClockWaiting(waiting) {
    if (state.waitingForExternalClock === waiting) return;

    update((draft) => {
        draft.waitingForExternalClock = waiting;
    });
}

function handleMidiTopologyChange() {
    if (!state.powered || !state.midi.clock.receiveEnabled) {
        render();
        return;
    }

    if (!state.midi.clock.receiveInputId) {
        if (hasAttachedClockInput()) {
            detachClockReceiver();
        }
        if (state.playing) {
            update((draft) => {
                draft.playing = false;
            });
        }
        setClockWaiting(false);
        render();
        return;
    }

    if (Tone.Transport.state === "started") {
        const attached = attachClockReceiver();
        setClockWaiting(attached);
    }

    render();
}

function startTransport() {
    if (!state.powered || state.playing) return;

    Tone.Transport.bpm.value = state.bpm;

    if (state.midi.clock.receiveEnabled) {
        if (!state.midi.clock.receiveInputId) {
            setClockWaiting(false);
            render();
            return;
        }

        stopInternalLoop();
        Tone.Transport.start();
        const attached = attachClockReceiver();
        setClockWaiting(attached);
        update((draft) => {
            draft.playing = false;
        });
        return;
    }

    detachClockReceiver();
    stopInternalLoop();
    engine.pulseCount = 0;
    engine.resetTimingPhases();
    loopId = Tone.Transport.scheduleRepeat((time) => {
        const stepResult = runEngineStep(time);
        if (state.midi.clock.sendEnabled) {
            sendClockTick(midi.getSelectedOutput(), time, stepResult.pulseCount === 1);
        }
    }, "16n");
    Tone.Transport.start();
    setPlaying(true);
}

function stopTransport() {
    stopInternalLoop();
    detachClockReceiver();
    Tone.Transport.stop();
    engine.stop();
    midi.stopAll();

    if (state.midi.clock.sendEnabled) {
        sendClockStop(midi.getSelectedOutput());
    }

    setPlaying(false);
    render();
}

async function powerOn() {
    if (state.powered) return;
    if (initializationPromise) return initializationPromise;

    initializationPromise = (async () => {
        try {
            await Tone.start();
            await midi.enable();
            update((draft) => {
                draft.powered = true;
            });
            render();
        } catch (error) {
            console.error("Failed to enable Tone/WebMidi", error);
        } finally {
            initializationPromise = null;
        }
    })();

    return initializationPromise;
}

function powerOff() {
    if (!state.powered) return;
    stopTransport();
    update((draft) => {
        draft.powered = false;
        draft.waitingForExternalClock = false;
        draft.playing = false;
    });
    render();
}

async function toggleTransport() {
    if (!state.powered) {
        await powerOn();
    }
    if (!state.powered) return;
    if (state.playing || state.waitingForExternalClock) {
        stopTransport();
    } else {
        startTransport();
    }
}

function bindInteractionBootstrap() {
    const bootstrap = async () => {
        if (state.powered || initializationPromise) return;
        await powerOn();
    };

    ["pointerdown", "keydown", "touchstart"].forEach((eventName) => {
        window.addEventListener(eventName, bootstrap, { passive: true });
    });
}

function updateGridFromInputs() {
    update((draft) => {
        draft.grid.cols = readIntInput("slider-cols", draft.grid.cols);
        draft.grid.rows = readIntInput("slider-rows", draft.grid.rows);
        draft.grid.offV = readIntInput("slider-offv", draft.grid.offV);
        draft.grid.offH = readIntInput("slider-offh", draft.grid.offH);
    });
    syncEngineFromState();
    render();
}

function updateEmitterAt(index, patch) {
    const emitter = state.emitters[index];
    if (!emitter) return;

    update((draft) => {
        const target = draft.emitters[index];
        Object.assign(target, patch);
    });
    engine.updateEmitter(index, patch);
    render();
}

function bindEvents() {
    document.getElementById("play-btn").addEventListener("click", async () => {
        await toggleTransport();
    });

    document.getElementById("slider-speed").addEventListener("input", (event) => {
        const bpm = Number.parseInt(event.target.value, 10);
        update((draft) => {
            draft.bpm = bpm;
        });
        Tone.Transport.bpm.value = bpm;
        render();
    });

    document.getElementById("slider-cols").addEventListener("input", updateGridFromInputs);
    document.getElementById("slider-rows").addEventListener("input", updateGridFromInputs);
    document.getElementById("slider-offv").addEventListener("input", updateGridFromInputs);
    document.getElementById("slider-offh").addEventListener("input", updateGridFromInputs);

    [0, 1].forEach((index) => {
        document.getElementById(`emit-${index}-x-inc`).addEventListener("click", () => updateEmitterAt(index, { x: state.emitters[index].x + 1 }));
        document.getElementById(`emit-${index}-x-dec`).addEventListener("click", () => updateEmitterAt(index, { x: state.emitters[index].x - 1 }));
        document.getElementById(`emit-${index}-y-inc`).addEventListener("click", () => updateEmitterAt(index, { y: state.emitters[index].y + 1 }));
        document.getElementById(`emit-${index}-y-dec`).addEventListener("click", () => updateEmitterAt(index, { y: state.emitters[index].y - 1 }));
        document.getElementById(`emit-${index}-num-inc`).addEventListener("click", () => updateEmitterAt(index, { spawnNum: clamp(state.emitters[index].spawnNum + 1, 1, 16) }));
        document.getElementById(`emit-${index}-num-dec`).addEventListener("click", () => updateEmitterAt(index, { spawnNum: clamp(state.emitters[index].spawnNum - 1, 1, 16) }));
        document.getElementById(`emit-${index}-den-inc`).addEventListener("click", () => updateEmitterAt(index, { spawnDen: clamp(state.emitters[index].spawnDen + 1, 1, 16) }));
        document.getElementById(`emit-${index}-den-dec`).addEventListener("click", () => updateEmitterAt(index, { spawnDen: clamp(state.emitters[index].spawnDen - 1, 1, 16) }));
        document.getElementById(`emit-${index}-life`).addEventListener("input", (event) => {
            updateEmitterAt(index, { decayRate: sliderToDecay(Number.parseInt(event.target.value, 10)) });
        });

        [
            [`emit-${index}-dir-dr`, { dx: 1, dy: 1 }],
            [`emit-${index}-dir-dl`, { dx: -1, dy: 1 }],
            [`emit-${index}-dir-ur`, { dx: 1, dy: -1 }],
            [`emit-${index}-dir-ul`, { dx: -1, dy: -1 }]
        ].forEach(([id, patch]) => {
            document.getElementById(id).addEventListener("click", () => updateEmitterAt(index, patch));
        });
    });

    document.getElementById("btn-scale-min").addEventListener("click", () => {
        update((draft) => {
            draft.scaleParams.scaleType = "minor";
        });
        render();
    });
    document.getElementById("btn-scale-maj").addEventListener("click", () => {
        update((draft) => {
            draft.scaleParams.scaleType = "major";
        });
        render();
    });
    document.getElementById("btn-scale-pen").addEventListener("click", () => {
        update((draft) => {
            draft.scaleParams.scaleType = "pentatonic";
        });
        render();
    });

    document.getElementById("str-octave").addEventListener("input", (event) => {
        update((draft) => {
            draft.scaleParams.octaveOffset = Number.parseInt(event.target.value, 10);
        });
        render();
    });

    document.getElementById("midi-port-select").addEventListener("change", async (event) => {
        if (!state.powered) {
            await powerOn();
        }
        midi.selectOutput(event.target.value);
        render();
    });

    document.getElementById("midi-clock-input-select").addEventListener("change", async (event) => {
        if (!state.powered) {
            await powerOn();
        }
        update((draft) => {
            draft.midi.clock.receiveInputId = event.target.value || null;
        });
        if (state.waitingForExternalClock || state.playing) {
            detachClockReceiver();
            if (state.midi.clock.receiveEnabled) {
                attachClockReceiver();
            }
        }
        render();
    });

    ["kick", "hat", "strings", "dots"].forEach((instrument) => {
        document.getElementById(`vel-${instrument}`).addEventListener("input", (event) => {
            update((draft) => {
                draft.midi.velocities[instrument] = Number.parseInt(event.target.value, 10);
            });
            render();
        });

        document.getElementById(`ch-${instrument}-inc`).addEventListener("click", () => {
            update((draft) => {
                draft.midi.channels[instrument] = clamp(draft.midi.channels[instrument] + 1, 0, 15);
            });
            render();
        });

        document.getElementById(`ch-${instrument}-dec`).addEventListener("click", () => {
            update((draft) => {
                draft.midi.channels[instrument] = clamp(draft.midi.channels[instrument] - 1, 0, 15);
            });
            render();
        });
    });

    ["kick", "hat"].forEach((instrument) => {
        document.getElementById(`map-${instrument}-inc`).addEventListener("click", () => {
            update((draft) => {
                draft.midi.noteMap[instrument] = clamp(draft.midi.noteMap[instrument] + 1, 0, 127);
            });
            render();
        });

        document.getElementById(`map-${instrument}-dec`).addEventListener("click", () => {
            update((draft) => {
                draft.midi.noteMap[instrument] = clamp(draft.midi.noteMap[instrument] - 1, 0, 127);
            });
            render();
        });
    });

    [["note-dr", 0], ["note-dl", 1], ["note-ur", 2], ["note-ul", 3]].forEach(([id, index]) => {
        document.getElementById(`${id}-inc`).addEventListener("click", () => {
            update((draft) => {
                draft.scaleParams.directionMap[index] = clamp((draft.scaleParams.directionMap[index] || 0) + 1, 0, 7);
            });
            render();
        });

        document.getElementById(`${id}-dec`).addEventListener("click", () => {
            update((draft) => {
                draft.scaleParams.directionMap[index] = clamp((draft.scaleParams.directionMap[index] || 0) - 1, 0, 7);
            });
            render();
        });
    });

    document.getElementById("btn-clock-send").addEventListener("click", () => {
        update((draft) => {
            draft.midi.clock.sendEnabled = !draft.midi.clock.sendEnabled;
        });
        render();
    });

    document.getElementById("btn-clock-recv").addEventListener("click", () => {
        const shouldEnable = !state.midi.clock.receiveEnabled;
        if (shouldEnable && state.playing) {
            stopTransport();
        }

        update((draft) => {
            draft.midi.clock.receiveEnabled = shouldEnable;
            if (
                shouldEnable &&
                !draft.midi.clock.receiveInputId &&
                draft.midi.availableInputs.length > 0
            ) {
                draft.midi.clock.receiveInputId = draft.midi.availableInputs[0].id;
            }
            draft.waitingForExternalClock = false;
        });

    if (!shouldEnable) {
        detachClockReceiver();
        setClockWaiting(false);
    }

    render();
    });

    document.getElementById("slider-mute").addEventListener("input", (event) => {
        update((draft) => {
            draft.muteGap = Number.parseInt(event.target.value, 10);
        });
        engine.setMuteGap(state.muteGap);
        render();
    });

    document.getElementById("btn-cross-mode").addEventListener("click", () => {
        update((draft) => {
            draft.permanentCrosses = !draft.permanentCrosses;
        });
        engine.setPermanentCrosses(state.permanentCrosses);
        render();
    });

    ["regrowth-num", "regrowth-den"].forEach((id) => {
        const key = id === "regrowth-num" ? "regrowthNum" : "regrowthDen";
        const min = id === "regrowth-num" ? 0 : 1;

        document.getElementById(`${id}-inc`).addEventListener("click", () => {
            update((draft) => {
                draft[key] = clamp(draft[key] + 1, min, 16);
            });
            engine.setRegrowth(state.regrowthNum, state.regrowthDen);
            render();
        });

        document.getElementById(`${id}-dec`).addEventListener("click", () => {
            update((draft) => {
                draft[key] = clamp(draft[key] - 1, min, 16);
            });
            engine.setRegrowth(state.regrowthNum, state.regrowthDen);
            render();
        });
    });

    document.getElementById("btn-regrowth-toggle").addEventListener("click", () => {
        update((draft) => {
            if (draft.regrowthNum > 0) {
                draft.regrowthNum = 0;
            } else {
                draft.regrowthNum = Math.max(1, draft.regrowthNum || 1);
                draft.regrowthDen = Math.max(1, draft.regrowthDen || 4);
            }
        });
        engine.setRegrowth(state.regrowthNum, state.regrowthDen);
        render();
    });

    document.getElementById("btn-mono-toggle").addEventListener("click", () => {
        update((draft) => {
            draft.midi.monophonic = !draft.midi.monophonic;
        });
        if (state.midi.monophonic) {
            midi.stopAll();
        }
        render();
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
        engine.resetSystem();
        render();
    });

    document.getElementById("btn-fill").addEventListener("click", () => {
        engine.fillGrid();
        render();
    });

    canvas.addEventListener("click", (event) => {
        engine.clickGrid(event.clientX, event.clientY, "left", canvas);
        render();
    });

    canvas.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        engine.clickGrid(event.clientX, event.clientY, "right", canvas);
        render();
    });

    window.addEventListener("beforeunload", () => {
        stopTransport();
    });

    window.addEventListener("resize", () => {
        resizeCanvas();
    });
}

subscribe(() => {
    render();
});

syncEngineFromState();
bindEvents();
bindInteractionBootstrap();
render();
applyLayoutMode();
resizeCanvas();
drawLoop();
