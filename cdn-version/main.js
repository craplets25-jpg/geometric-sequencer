import { state, subscribe, update } from "./state.js";
import { PhysicsEngine } from "./physics.js";
import { CanvasRenderer } from "./canvas.js";
import { MidiOutputManager } from "./midi-output.js";
import { MidiClockReceiver, sendClockStop, sendClockTick } from "./midi-clock.js";
import { UIController } from "./ui.js";

const root = document.getElementById("app");

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function sliderToDecay(value) {
    const minDecay = 0.001;
    const maxDecay = 0.2;
    const t = clamp((value - 1) / 99, 0, 1);
    return maxDecay * Math.pow(minDecay / maxDecay, t);
}

const ui = new UIController(root, {
    onToggleTransport: () => toggleTransport(),
    onGridInput: () => updateGridFromInputs(),
    onTempoChange: (value) => {
        const bpm = Number.parseInt(value, 10);
        update((draft) => {
            draft.bpm = bpm;
        });
        Tone.Transport.bpm.value = bpm;
        render();
    },
    onToggleClockSend: () => {
        update((draft) => {
            draft.midi.clock.sendEnabled = !draft.midi.clock.sendEnabled;
        });
        render();
    },
    onToggleClockReceive: () => {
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
    },
    onMidiPortChange: async (portId) => {
        if (!state.powered) {
            await powerOn();
        }
        midi.selectOutput(portId);
        render();
    },
    onDefaultOutputChange: async (portId) => {
        if (!state.powered) {
            await powerOn();
        }
        midi.selectOutput(portId);
        render();
    },
    onFamilyOutputOverrideChange: (family, outputId) => {
        midi.setFamilyOutputOverride(family, outputId);
        render();
    },
    onClockInputChange: async (inputId) => {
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
    },
    onChannelChange: (instrument, delta) => {
        update((draft) => {
            draft.midi.channels[instrument] = clamp(draft.midi.channels[instrument] + delta, 0, 15);
        });
        midi.clearFamilyCCCache(instrument);
        midi.resendFamilyAssignedCC(instrument);
        render();
    },
    onEmitterChange: (index, payload) => {
        const emitter = state.emitters[index];
        if (!emitter) return;
        const patch = {};
        if (payload.axis === "x") patch.x = emitter.x + payload.delta;
        if (payload.axis === "y") patch.y = emitter.y + payload.delta;
        if (payload.axis === "spawnNum") patch.spawnNum = clamp(emitter.spawnNum + payload.delta, 1, 16);
        if (payload.axis === "spawnDen") patch.spawnDen = clamp(emitter.spawnDen + payload.delta, 1, 16);
        updateEmitterAt(index, patch);
    },
    onEmitterLife: (index, value) => updateEmitterAt(index, { decayRate: sliderToDecay(Number.parseInt(value, 10)) }),
    onEmitterDirection: (index, patch) => updateEmitterAt(index, patch),
    onScaleType: (scaleType) => {
        update((draft) => {
            draft.scaleParams.scaleType = scaleType;
        });
        render();
    },
    onOctaveChange: (value) => {
        update((draft) => {
            draft.scaleParams.octaveOffset = Number.parseInt(value, 10);
        });
        render();
    },
    onDotOctaveChange: (value) => {
        update((draft) => {
            draft.scaleParams.octaveOffset = Number.parseInt(value, 10);
        });
        render();
    },
    onStringOctaveChange: (value) => {
        update((draft) => {
            draft.scaleParams.stringOctaveOffset = Number.parseInt(value, 10);
        });
        render();
    },
    onDotDirectionMap: (index, delta) => {
        update((draft) => {
            draft.scaleParams.dotDirectionMap[index] = clamp((draft.scaleParams.dotDirectionMap[index] || 0) + delta, 0, 7);
        });
        render();
    },
    onStringDirectionMap: (index, delta) => {
        update((draft) => {
            draft.scaleParams.stringDirectionMap[index] = clamp((draft.scaleParams.stringDirectionMap[index] || 0) + delta, 0, 7);
        });
        render();
    },
    onNoteMapChange: (instrument, delta) => {
        update((draft) => {
            draft.midi.noteMap[instrument] = clamp(draft.midi.noteMap[instrument] + delta, 0, 127);
        });
        render();
    },
    onMuteGap: (value) => {
        update((draft) => {
            draft.muteGap = Number.parseInt(value, 10);
        });
        engine.setMuteGap(state.muteGap);
        render();
    },
    onToggleCrossMode: () => {
        update((draft) => {
            draft.permanentCrosses = !draft.permanentCrosses;
        });
        engine.setPermanentCrosses(state.permanentCrosses);
        render();
    },
    onVelocityChange: (instrument, value) => {
        update((draft) => {
            draft.midi.velocities[instrument] = Number.parseInt(value, 10);
        });
        render();
    },
    onDurationChange: (instrument, part, delta) => {
        update((draft) => {
            draft.midi.durations[instrument][part] = clamp(draft.midi.durations[instrument][part] + delta, 1, 32);
        });
        render();
    },
    onPolyphonyChange: (instrument, delta) => {
        update((draft) => {
            draft.midi.polyphony[instrument] = clamp(draft.midi.polyphony[instrument] + delta, 1, 64);
        });
        render();
    },
    onRegrowthAdjust: (key, delta) => {
        const min = key === "regrowthNum" ? 0 : 1;
        update((draft) => {
            draft[key] = clamp(draft[key] + delta, min, 16);
        });
        engine.setRegrowth(state.regrowthNum, state.regrowthDen);
        render();
    },
    onRegrowthToggle: () => {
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
    },
    onMonoToggle: () => {
        update((draft) => {
            draft.midi.monophonic = !draft.midi.monophonic;
        });
        if (state.midi.monophonic) {
            midi.stopAll();
        }
        render();
    },
    onCrossesLosslessToggle: () => {
        update((draft) => {
            draft.crossesLossless = !draft.crossesLossless;
        });
        engine.setCrossesLossless(state.crossesLossless);
        render();
    },
    onLifetimeCapAdjust: (key, delta) => {
        update((draft) => {
            draft[key] = clamp(draft[key] + delta, 1, 16);
        });
        engine.setLifetimeCap(state.lifetimeCapNum, state.lifetimeCapDen);
        render();
    },
    onCCValueChange: (family, param, value) => {
        update((draft) => {
            draft.midi.ccValues[family][param] = clamp(Number.parseInt(value, 10), 0, 127);
        });
        midi.sendAssignedCC(family, param);
        render();
    },
    onCCAssignChange: (family, param, delta) => {
        update((draft) => {
            const current = draft.midi.ccAssignments[family][param];
            const next = current == null ? (delta > 0 ? 0 : 127) : clamp(current + delta, 0, 127);
            draft.midi.ccAssignments[family][param] = next;
        });
        midi.clearFamilyCCCache(family);
        midi.sendAssignedCC(family, param);
        render();
    },
    onResetAll: () => {
        engine.resetSystem();
        render();
    },
    onFillDots: () => {
        engine.fillGrid();
        render();
    }
});

ui.bind();
const canvas = ui.getCanvas();
const midi = new MidiOutputManager(state, handleMidiTopologyChange);
let loopId = null;
let clockReceiver = null;
let initializationPromise = null;

const engine = new PhysicsEngine(state, () => {
    render();
});

const renderer = new CanvasRenderer(canvas, engine, state);

function getLayoutMode() {
    if (window.matchMedia("(max-width: 479px)").matches) return "mobile";
    if (window.matchMedia("(orientation: landscape) and (max-height: 490px)").matches) return "mobile-landscape";
    if (window.matchMedia("(max-width: 991px)").matches) return "tablet";
    return "desktop";
}

function applyLayoutMode() {
    root.dataset.layout = getLayoutMode();
}

function syncEngineFromState() {
    engine.resize(state.grid.cols, state.grid.rows);
    engine.setOffsets(state.grid.offV, state.grid.offH);
    engine.setMuteGap(state.muteGap);
    engine.setPermanentCrosses(state.permanentCrosses);
    engine.setRegrowth(state.regrowthNum, state.regrowthDen);
    engine.setCrossesLossless(state.crossesLossless);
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
        if (!nextPlaying) draft.waitingForExternalClock = false;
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
    stepResult.events.forEach((event) => midi.trigger(event.type, event.time, event));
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
    if (clockReceiver) clockReceiver.detach();
}

function setClockWaiting(waiting) {
    if (state.waitingForExternalClock === waiting) return;
    update((draft) => {
        draft.waitingForExternalClock = waiting;
    });
}

function handleMidiTopologyChange() {
    if (!state.powered || !state.midi.clock.receiveEnabled) return render();

    if (!state.midi.clock.receiveInputId) {
        if (hasAttachedClockInput()) detachClockReceiver();
        if (state.playing) {
            update((draft) => {
                draft.playing = false;
            });
        }
        setClockWaiting(false);
        return render();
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

    if (state.midi.clock.sendEnabled) sendClockStop(midi.getSelectedOutput());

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
    const next = ui.readGridInputs();
    update((draft) => {
        draft.grid.cols = next.cols;
        draft.grid.rows = next.rows;
        draft.grid.offV = next.offV;
        draft.grid.offH = next.offH;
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

function bindCanvasAndWindowEvents() {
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
bindCanvasAndWindowEvents();
bindInteractionBootstrap();
render();
applyLayoutMode();
resizeCanvas();
drawLoop();
