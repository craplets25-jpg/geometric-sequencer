import { state, subscribe, update } from "./state.js";
import { PhysicsEngine } from "./physics.js";
import { CanvasRenderer } from "./canvas.js";
import { MidiOutputManager } from "./midi-output.js";
import { MidiClockReceiver, sendClockStop, sendClockTick } from "./midi-clock.js";
import { createUI } from "./ui.js";

const root = document.getElementById("app");
const midi = new MidiOutputManager(state, handleMidiTopologyChange);
let loopId = null;
let clockReceiver = null;
let initializationPromise = null;

const engine = new PhysicsEngine(state, () => {
    render();
});

const ui = createUI(root, {
    onToggleTransport: toggleTransport,
    onBpmChange: handleBpmChange,
    onGridChange: handleGridChange,
    onOutputChange: handleOutputChange,
    onClockInputChange: handleClockInputChange,
    onToggleClockSend: handleToggleClockSend,
    onToggleClockReceive: handleToggleClockReceive,
    onChannelChange: handleChannelChange,
    onEmitterPatch: handleEmitterPatch,
    onEmitterLifeChange: handleEmitterLifeChange,
    onScaleTypeChange: handleScaleTypeChange,
    onOctaveOffsetChange: handleOctaveOffsetChange,
    onDirectionMapChange: handleDirectionMapChange,
    onNoteMapChange: handleNoteMapChange,
    onMuteGapChange: handleMuteGapChange,
    onToggleCrossMode: handleToggleCrossMode,
    onVelocityChange: handleVelocityChange,
    onRegrowthChange: handleRegrowthChange,
    onToggleRegrowth: handleToggleRegrowth,
    onLifetimeCapChange: handleLifetimeCapChange,
    onToggleCrossesLossless: handleToggleCrossesLossless,
    onToggleMono: handleToggleMono,
    onClear: handleClear,
    onFill: handleFill,
    onCanvasPrimary: handleCanvasPrimary,
    onCanvasSecondary: handleCanvasSecondary
});

const canvas = ui.canvas;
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
    engine.setCrossesLossless(state.crossesLossless);
    engine.setRegrowth(state.regrowthNum, state.regrowthDen);
    engine.setLifetimeCap(state.lifetimeCapNum, state.lifetimeCapDen);

    state.emitters.forEach((emitter, index) => {
        engine.updateEmitter(index, emitter);
    });
}

function render() {
    ui.render(state);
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

function handleGridChange(nextGrid) {
    update((draft) => {
        draft.grid.cols = nextGrid.cols;
        draft.grid.rows = nextGrid.rows;
        draft.grid.offV = nextGrid.offV;
        draft.grid.offH = nextGrid.offH;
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

function handleBpmChange(bpm) {
    update((draft) => {
        draft.bpm = bpm;
    });
    Tone.Transport.bpm.value = bpm;
    render();
}

async function handleOutputChange(outputId) {
    if (!state.powered) {
        await powerOn();
    }
    midi.selectOutput(outputId);
    render();
}

async function handleClockInputChange(inputId) {
    if (!state.powered) {
        await powerOn();
    }
    update((draft) => {
        draft.midi.clock.receiveInputId = inputId || null;
    });
    if (state.waitingForExternalClock || state.playing) {
        detachClockReceiver();
        if (state.midi.clock.receiveEnabled) {
            attachClockReceiver();
        }
    }
    render();
}

function handleToggleClockSend() {
    update((draft) => {
        draft.midi.clock.sendEnabled = !draft.midi.clock.sendEnabled;
    });
    render();
}

function handleToggleClockReceive() {
    const shouldEnable = !state.midi.clock.receiveEnabled;
    if (shouldEnable && state.playing) {
        stopTransport();
    }

    update((draft) => {
        draft.midi.clock.receiveEnabled = shouldEnable;
        if (shouldEnable && !draft.midi.clock.receiveInputId && draft.midi.availableInputs.length > 0) {
            draft.midi.clock.receiveInputId = draft.midi.availableInputs[0].id;
        }
        draft.waitingForExternalClock = false;
    });

    if (!shouldEnable) {
        detachClockReceiver();
        setClockWaiting(false);
    }

    render();
}

function handleChannelChange(instrument, delta) {
    update((draft) => {
        draft.midi.channels[instrument] = clamp(draft.midi.channels[instrument] + delta, 0, 15);
    });
    render();
}

function handleEmitterPatch(index, patch) {
    const emitter = state.emitters[index];
    if (!emitter) return;

    const normalized = {};
    if (patch.xDelta) normalized.x = emitter.x + patch.xDelta;
    if (patch.yDelta) normalized.y = emitter.y + patch.yDelta;
    if (patch.spawnNumDelta) normalized.spawnNum = clamp(emitter.spawnNum + patch.spawnNumDelta, 1, 16);
    if (patch.spawnDenDelta) normalized.spawnDen = clamp(emitter.spawnDen + patch.spawnDenDelta, 1, 16);
    if (patch.dx !== undefined) normalized.dx = patch.dx;
    if (patch.dy !== undefined) normalized.dy = patch.dy;

    updateEmitterAt(index, normalized);
}

function handleEmitterLifeChange(index, sliderValue) {
    updateEmitterAt(index, { decayRate: sliderToDecay(sliderValue) });
}

function handleScaleTypeChange(scaleType) {
    update((draft) => {
        draft.scaleParams.scaleType = scaleType;
    });
    render();
}

function handleOctaveOffsetChange(octaveOffset) {
    update((draft) => {
        draft.scaleParams.octaveOffset = octaveOffset;
    });
    render();
}

function handleDirectionMapChange(index, delta) {
    update((draft) => {
        draft.scaleParams.directionMap[index] = clamp((draft.scaleParams.directionMap[index] || 0) + delta, 0, 7);
    });
    render();
}

function handleNoteMapChange(instrument, delta) {
    update((draft) => {
        draft.midi.noteMap[instrument] = clamp(draft.midi.noteMap[instrument] + delta, 0, 127);
    });
    render();
}

function handleMuteGapChange(value) {
    update((draft) => {
        draft.muteGap = value;
    });
    engine.setMuteGap(state.muteGap);
    render();
}

function handleToggleCrossMode() {
    update((draft) => {
        draft.permanentCrosses = !draft.permanentCrosses;
    });
    engine.setPermanentCrosses(state.permanentCrosses);
    render();
}

function handleVelocityChange(instrument, value) {
    update((draft) => {
        draft.midi.velocities[instrument] = value;
    });
    render();
}

function handleRegrowthChange(key, delta) {
    const min = key === "regrowthNum" ? 0 : 1;
    update((draft) => {
        draft[key] = clamp(draft[key] + delta, min, 16);
    });
    engine.setRegrowth(state.regrowthNum, state.regrowthDen);
    render();
}

function handleToggleRegrowth() {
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
}

function handleLifetimeCapChange(key, delta) {
    update((draft) => {
        draft[key] = clamp(draft[key] + delta, 1, 16);
    });
    engine.setLifetimeCap(state.lifetimeCapNum, state.lifetimeCapDen);
    render();
}

function handleToggleCrossesLossless() {
    update((draft) => {
        draft.crossesLossless = !draft.crossesLossless;
    });
    engine.setCrossesLossless(state.crossesLossless);
    render();
}

function handleToggleMono() {
    update((draft) => {
        draft.midi.monophonic = !draft.midi.monophonic;
    });
    if (state.midi.monophonic) {
        midi.stopAll();
    }
    render();
}

function handleClear() {
    engine.resetSystem();
    render();
}

function handleFill() {
    engine.fillGrid();
    render();
}

function handleCanvasPrimary(event) {
    engine.clickGrid(event.clientX, event.clientY, "left", canvas);
    render();
}

function handleCanvasSecondary(event) {
    engine.clickGrid(event.clientX, event.clientY, "right", canvas);
    render();
}

function bindGlobalEvents() {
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
ui.bind();
bindGlobalEvents();
bindInteractionBootstrap();
render();
applyLayoutMode();
resizeCanvas();
drawLoop();
