import { state, subscribe, update } from "./state.js";
import { PhysicsEngineAdapter } from "./physics-engine-adapter.js";
import { CanvasRenderer } from "./canvas.js";
import { MidiOutputManager } from "./midi-output.js";
import { MidiClockManager } from "./midi-clock.js";
import { EventScheduler } from "./event-scheduler.js";
import { createUI } from "./ui.js";

const root = document.getElementById("app");
const midi = new MidiOutputManager(state, handleMidiTopologyChange);
let loopId = null;
let clockSendLoopId = null;
let clockSendNeedsStart = false;
let clockReceiver = null;
let initializationPromise = null;
let webMidiToToneOffsetSeconds = null;

const engine = new PhysicsEngineAdapter(state);
const eventScheduler = new EventScheduler();
let canvasDirty = true;
let redrawScheduled = false;
const timingDiagnostics = {
    stepsProcessed: 0,
    noteEventsEmitted: 0,
    lateEvents: 0,
    maxLatenessMs: 0,
    lastStepDurationMs: 0,
    maxStepDurationMs: 0,
    queueDepth: 0,
    maxQueueDepth: 0
};
let diagnosticsLastLogAt = 0;

window.__timingDiagnostics = timingDiagnostics;

const ui = createUI(root, {
    onToggleTransport: toggleTransport,
    onBpmChange: handleBpmChange,
    onGridChange: handleGridChange,
    onOutputChange: handleOutputChange,
    onOutputOverrideChange: handleOutputOverrideChange,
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
    onDurationChange: handleDurationChange,
    onPolyphonyChange: handlePolyphonyChange,
    onExpressionAssignmentChange: handleExpressionAssignmentChange,
    onExpressionValueChange: handleExpressionValueChange,
    onRegrowthChange: handleRegrowthChange,
    onToggleRegrowth: handleToggleRegrowth,
    onBirthDecayChange: handleBirthDecayChange,
    onLifetimeCapChange: handleLifetimeCapChange,
    onToggleCrossesLossless: handleToggleCrossesLossless,
    onDecayCurveShapeChange: handleDecayCurveShapeChange,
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

function sliderToBirthDecay(value) {
    const maxBirthDecay = 0.05;
    return clamp(value / 100, 0, 1) * maxBirthDecay;
}

function syncEngineFromState() {
    engine.syncFromState(state);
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

function performCanvasRedraw() {
    redrawScheduled = false;
    if (!canvasDirty) {
        return;
    }

    resizeCanvas();
    renderer.draw();
    canvasDirty = false;
}

function scheduleCanvasRedraw() {
    if (redrawScheduled) {
        return;
    }
    redrawScheduled = true;
    requestAnimationFrame(performCanvasRedraw);
}

function requestCanvasRender() {
    canvasDirty = true;
    scheduleCanvasRedraw();
}

function requestMusicalCanvasRender(time) {
    Tone.Draw.schedule(() => {
        requestCanvasRender();
    }, time);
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

function ensureTransportLoop() {
    if (loopId !== null) {
        return;
    }

    loopId = Tone.Transport.scheduleRepeat((time) => {
        runEngineStep(time);
    }, "16n");
}

function stopClockSendLoop() {
    if (clockSendLoopId !== null) {
        Tone.Transport.clear(clockSendLoopId);
        clockSendLoopId = null;
    }
    clockSendNeedsStart = false;
}

function ensureClockSendLoop() {
    if (!state.midi.clock.sendEnabled || state.midi.clock.receiveEnabled) {
        stopClockSendLoop();
        return;
    }

    if (clockSendLoopId !== null) {
        return;
    }

    clockSendNeedsStart = true;
    clockSendLoopId = Tone.Transport.scheduleRepeat((time) => {
        const output = midi.getSelectedOutput();
        if (!output) return;

        MidiClockManager.sendPulse(output, time, clockSendNeedsStart);
        if (clockSendNeedsStart) {
            clockSendNeedsStart = false;
        }
    }, "8i");
}

function calibrateWebMidiToTone() {
    // Compute a stable offset between WebMidi timestamps (performance.now() in ms)
    // and Tone.js AudioContext time (seconds). Both clocks are monotonic but have
    // different epochs; this offset bridges them so incoming clock pulse timestamps
    // can be mapped directly to Tone schedule times.
    webMidiToToneOffsetSeconds = Tone.immediate() - performance.now() / 1000;
}

function webMidiTimestampToToneTime(timestampMs) {
    if (webMidiToToneOffsetSeconds === null) {
        calibrateWebMidiToTone();
    }
    return webMidiToToneOffsetSeconds + timestampMs / 1000;
}

function runExternalClockTick(clockTick) {
    if (!state.playing) {
        return;
    }

    if (clockTick.clockCount % 6 !== 0) {
        return;
    }

    const derivedTime = webMidiTimestampToToneTime(clockTick.timestamp);
    const stepTime = Math.max(Tone.immediate(), derivedTime);
    runEngineStep(stepTime);
}

function flushScheduledEvents(time) {
    const scheduledAt = Tone.immediate();
    const events = eventScheduler.drainEventsAt(time);
    if (events.length === 0) {
        return;
    }

    timingDiagnostics.noteEventsEmitted += events.length;

    let lateEventsInBatch = 0;
    let maxLatenessMsForBatch = 0;

    events.forEach((event) => {
        const eventLatenessMs = Math.max(0, (scheduledAt - event.time) * 1000);
        if (eventLatenessMs > 1) {
            lateEventsInBatch += 1;
            if (eventLatenessMs > maxLatenessMsForBatch) {
                maxLatenessMsForBatch = eventLatenessMs;
            }
        }

        midi.trigger(event.type, event.time, event);
    });

    if (lateEventsInBatch > 0) {
        timingDiagnostics.lateEvents += lateEventsInBatch;
        timingDiagnostics.maxLatenessMs = Math.max(
            timingDiagnostics.maxLatenessMs,
            maxLatenessMsForBatch
        );
    }
}

function maybeLogTimingDiagnostics() {
    const nowMs = performance.now();
    if (nowMs - diagnosticsLastLogAt < 2000) return;

    diagnosticsLastLogAt = nowMs;
    console.debug("[timing]", {
        stepsProcessed: timingDiagnostics.stepsProcessed,
        noteEventsEmitted: timingDiagnostics.noteEventsEmitted,
        lateEvents: timingDiagnostics.lateEvents,
        maxLatenessMs: Number(timingDiagnostics.maxLatenessMs.toFixed(3)),
        lastStepDurationMs: Number(timingDiagnostics.lastStepDurationMs.toFixed(3)),
        maxStepDurationMs: Number(timingDiagnostics.maxStepDurationMs.toFixed(3)),
        queueDepth: timingDiagnostics.queueDepth,
        maxQueueDepth: timingDiagnostics.maxQueueDepth
    });
}

function runEngineStep(time) {
    const startedAt = performance.now();
    const stepResult = engine.tick(time);
    timingDiagnostics.stepsProcessed++;
    eventScheduler.primeFromStep(stepResult);
    const queueStats = eventScheduler.getStats();
    timingDiagnostics.queueDepth = queueStats.queued;
    timingDiagnostics.maxQueueDepth = Math.max(timingDiagnostics.maxQueueDepth, queueStats.queued);
    flushScheduledEvents(time);
    timingDiagnostics.lastStepDurationMs = performance.now() - startedAt;
    timingDiagnostics.maxStepDurationMs = Math.max(
        timingDiagnostics.maxStepDurationMs,
        timingDiagnostics.lastStepDurationMs
    );
    maybeLogTimingDiagnostics();
    requestMusicalCanvasRender(time);
    return stepResult;
}

function hasAttachedClockInput() {
    return Boolean(clockReceiver && clockReceiver.input);
}

function attachClockReceiver() {
    if (!clockReceiver) {
        clockReceiver = new MidiClockManager.Receiver(
            (clockTick) => {
                runExternalClockTick(clockTick);
            },
            () => {
                calibrateWebMidiToTone();
                engine.resetTimingState();
                eventScheduler.clear();
                update((draft) => {
                    draft.playing = true;
                    draft.waitingForExternalClock = false;
                });
            },
            () => {
                midi.stopAll();
                eventScheduler.clear();
                update((draft) => {
                    draft.playing = false;
                    draft.waitingForExternalClock = true;
                });
            },
            (bpm) => {
                update((draft) => {
                    draft.bpm = bpm;
                });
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
        midi.sendConfiguredCCs(true);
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
        midi.sendConfiguredCCs(true);
        render();
        return;
    }

    if (state.waitingForExternalClock || state.playing) {
        const attached = attachClockReceiver();
        setClockWaiting(attached && !state.playing);
    }

    midi.sendConfiguredCCs(true);
    render();
}

function startTransport() {
    if (!state.powered || state.playing) return;

    Tone.Transport.bpm.value = state.bpm;

    engine.resetTimingState();
    eventScheduler.clear();

    if (state.midi.clock.receiveEnabled) {
        stopInternalLoop();
        stopClockSendLoop();
        Tone.Transport.stop();

        if (!state.midi.clock.receiveInputId) {
            setClockWaiting(false);
            render();
            return;
        }

        const attached = attachClockReceiver();
        setClockWaiting(attached);
        if (!attached) {
            update((draft) => {
                draft.playing = false;
            });
        }
        return;
    }

    detachClockReceiver();
    ensureTransportLoop();
    ensureClockSendLoop();
    Tone.Transport.start();
    setPlaying(true);
}

function stopTransport() {
    stopInternalLoop();
    stopClockSendLoop();
    detachClockReceiver();
    Tone.Transport.stop();
    engine.stop();
    eventScheduler.clear();
    midi.stopAll();

    if (state.midi.clock.sendEnabled && !state.midi.clock.receiveEnabled) {
        MidiClockManager.sendStop(midi.getSelectedOutput());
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
    void syncEngineFromState();
    requestCanvasRender();
    render();
}

function updateEmitterAt(index, patch) {
    const emitter = state.emitters[index];
    if (!emitter) return;

    update((draft) => {
        const target = draft.emitters[index];
        Object.assign(target, patch);
    });
    void engine.updateEmitter(index, patch);
    requestCanvasRender();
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
    midi.stopAll();
    midi.selectOutput(outputId);
    render();
}

async function handleOutputOverrideChange(family, outputId) {
    if (!state.powered) {
        await powerOn();
    }
    midi.stopAll();
    update((draft) => {
        draft.midi.outputOverrides[family] = outputId || null;
    });
    midi.sendConfiguredCCs(true);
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
            const attached = attachClockReceiver();
            setClockWaiting(attached && !state.playing);
        }
    }
    render();
}

function handleToggleClockSend() {
    const enableSend = !state.midi.clock.sendEnabled;
    update((draft) => {
        draft.midi.clock.sendEnabled = enableSend;
    });

    if (state.playing && !state.midi.clock.receiveEnabled) {
        if (enableSend) {
            ensureClockSendLoop();
        } else {
            stopClockSendLoop();
            MidiClockManager.sendStop(midi.getSelectedOutput());
        }
    }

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

    if (shouldEnable) {
        stopClockSendLoop();
    } else {
        detachClockReceiver();
        setClockWaiting(false);
        if (state.playing) {
            ensureTransportLoop();
            ensureClockSendLoop();
            Tone.Transport.start();
        }
    }

    render();
}

function handleChannelChange(instrument, delta) {
    midi.stopAll();
    update((draft) => {
        draft.midi.channels[instrument] = clamp(draft.midi.channels[instrument] + delta, 0, 15);
    });
    midi.sendConfiguredCCs(true);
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

function handleOctaveOffsetChange(target, octaveOffset) {
    update((draft) => {
        if (target === "strings") {
            draft.scaleParams.stringOctaveOffset = octaveOffset;
            return;
        }
        draft.scaleParams.octaveOffset = octaveOffset;
    });
    render();
}

function handleDirectionMapChange(target, index, delta) {
    update((draft) => {
        const mapKey = target === "strings" ? "stringDirectionMap" : "dotDirectionMap";
        draft.scaleParams[mapKey][index] = clamp((draft.scaleParams[mapKey][index] || 0) + delta, 0, 7);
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
    void engine.setMuteGap(state.muteGap);
    requestCanvasRender();
    render();
}

function handleToggleCrossMode() {
    update((draft) => {
        draft.permanentCrosses = !draft.permanentCrosses;
    });
    void engine.setPermanentCrosses(state.permanentCrosses);
    requestCanvasRender();
    render();
}

function handleVelocityChange(instrument, value) {
    update((draft) => {
        draft.midi.velocities[instrument] = value;
    });
    render();
}

function handleDurationChange(instrument, key, delta) {
    update((draft) => {
        const min = key === "num" ? 1 : 1;
        draft.midi.durations[instrument][key] = clamp(draft.midi.durations[instrument][key] + delta, min, 16);
    });
    render();
}

function handlePolyphonyChange(instrument, delta) {
    update((draft) => {
        draft.midi.polyphony[instrument] = clamp(draft.midi.polyphony[instrument] + delta, 1, 32);
    });
    render();
}

function handleExpressionAssignmentChange(family, parameter, controller) {
    update((draft) => {
        draft.midi.ccAssignments[family][parameter] = controller;
    });
    midi.sendConfiguredCCs(true);
    render();
}

function handleExpressionValueChange(family, parameter, value) {
    const numericValue = Number.parseFloat(value);
    if (!Number.isFinite(numericValue)) return;

    update((draft) => {
        draft.midi.ccValues[family][parameter] = numericValue;
    });
    midi.sendConfiguredCCs();
    render();
}

function handleRegrowthChange(key, delta) {
    const min = key === "regrowthNum" ? 0 : 1;
    update((draft) => {
        draft[key] = clamp(draft[key] + delta, min, 16);
    });
    void engine.setRegrowth(state.regrowthNum, state.regrowthDen);
    requestCanvasRender();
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
    void engine.setRegrowth(state.regrowthNum, state.regrowthDen);
    requestCanvasRender();
    render();
}

function handleBirthDecayChange(value) {
    update((draft) => {
        draft.birthDecayRate = sliderToBirthDecay(value);
    });
    void engine.setBirthDecayRate(state.birthDecayRate);
    requestCanvasRender();
    render();
}

function handleLifetimeCapChange(key, delta) {
    update((draft) => {
        draft[key] = clamp(draft[key] + delta, 1, 16);
    });
    void engine.setLifetimeCap(state.lifetimeCapNum, state.lifetimeCapDen);
    requestCanvasRender();
    render();
}

function handleToggleCrossesLossless() {
    update((draft) => {
        draft.crossesLossless = !draft.crossesLossless;
    });
    void engine.setCrossesLossless(state.crossesLossless);
    requestCanvasRender();
    render();
}

function handleDecayCurveShapeChange(value) {
    update((draft) => {
        draft.decayCurveShape = value;
    });
    void engine.setDecayCurveShape(state.decayCurveShape);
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
    void engine.resetSystem();
    requestCanvasRender();
    render();
}

function handleFill() {
    void engine.fillGrid();
    requestCanvasRender();
    render();
}

function handleCanvasPrimary(event) {
    void engine.clickGrid(event.clientX, event.clientY, "left", canvas);
    requestCanvasRender();
    render();
}

function handleCanvasSecondary(event) {
    // Right-click cross editing intentionally disabled in rescue patch.
    // Context-menu suppression is still handled in CanvasView.
    void event;
}

function bindGlobalEvents() {
    window.addEventListener("beforeunload", () => {
        stopTransport();
    });

    window.addEventListener("resize", () => {
        requestCanvasRender();
    });
}

subscribe(() => {
    requestCanvasRender();
    render();
});

async function initializeApp() {
    syncEngineFromState();
    ui.bind();
    bindGlobalEvents();
    bindInteractionBootstrap();
    render();
    applyLayoutMode();
    requestCanvasRender();
}

initializeApp().catch((error) => {
    console.error("Failed to initialize app", error);
});
