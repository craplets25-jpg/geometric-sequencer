import { PhysicsEngine } from "./physics.js";

let engine = null;
let workerState = null;

function cloneState(state) {
    return structuredClone(state);
}

function serializeTraveler(traveler) {
    return {
        isActive: traveler.isActive,
        x: traveler.x,
        y: traveler.y,
        dx: traveler.dx,
        dy: traveler.dy,
        color: traveler.color,
        life: traveler.life,
        decay: traveler.decay,
        pulseAge: traveler.pulseAge,
        impactAge: traveler.impactAge,
        impactType: traveler.impactType,
        hasDampingStarted: traveler.hasDampingStarted
    };
}

function serializeEmitter(emitter) {
    return {
        x: emitter.x,
        y: emitter.y,
        dx: emitter.dx,
        dy: emitter.dy,
        color: emitter.color,
        decayRate: emitter.decayRate,
        spawnNum: emitter.spawnNum,
        spawnDen: emitter.spawnDen,
        stepInterval: emitter.stepInterval,
        nextPulse: emitter.nextPulse
    };
}

function snapshot() {
    return {
        cols: engine.cols,
        rows: engine.rows,
        offsetV: engine.offsetV,
        offsetH: engine.offsetH,
        muteGap: engine.muteGap,
        permanentCrosses: engine.permanentCrosses,
        crossesLossless: engine.crossesLossless,
        regrowthNum: engine.regrowthNum,
        regrowthDen: engine.regrowthDen,
        birthDecayRate: engine.birthDecayRate,
        lifetimeCapNum: engine.lifetimeCapNum,
        lifetimeCapDen: engine.lifetimeCapDen,
        impactDynamics: { ...(engine.impactDynamics || {}) },
        gridVersion: engine.gridVersion,
        pulseCount: engine.pulseCount,
        grid: Array.from(engine.grid),
        emitters: engine.emitters.map(serializeEmitter),
        travelers: engine.travelers.map(serializeTraveler)
    };
}

function ensureEngine() {
    if (!engine) {
        throw new Error("Physics worker is not initialized.");
    }
}

function syncFromState(nextState) {
    workerState = cloneState(nextState);

    if (!engine) {
        engine = new PhysicsEngine(workerState, () => {});
        return;
    }

    engine.state = workerState;
    engine.resize(workerState.grid.cols, workerState.grid.rows);
    engine.setOffsets(workerState.grid.offV, workerState.grid.offH);
    engine.setMuteGap(workerState.muteGap);
    engine.setPermanentCrosses(workerState.permanentCrosses);
    engine.setCrossesLossless(workerState.crossesLossless);
    engine.setRegrowth(workerState.regrowthNum, workerState.regrowthDen);
    engine.setBirthDecayRate(workerState.birthDecayRate);
    engine.setLifetimeCap(workerState.lifetimeCapNum, workerState.lifetimeCapDen);
    engine.setImpactDynamics(workerState.impactDynamics);
    workerState.emitters.forEach((emitter, index) => {
        engine.updateEmitter(index, emitter);
    });
}

function toggleCell({ x, y, button }) {
    if (x < 0 || x >= engine.cols || y < 0 || y >= engine.rows) {
        return;
    }

    const current = engine.getCell(x, y);
    if (button === "right") {
        engine.setCell(x, y, current === 2 ? 0 : 2);
    } else {
        engine.setCell(x, y, current === 1 ? 0 : 1);
    }

    engine.markGridDirty();
}

function resetTimingState() {
    engine.pulseCount = 0;
    engine.resetTimingPhases();
}

function handleCall(message) {
    const { requestId, operation, payload } = message;

    try {
        let result = null;

        if (operation === "init") {
            syncFromState(payload.state);
        } else {
            ensureEngine();

            switch (operation) {
                case "syncFromState":
                    syncFromState(payload.state);
                    break;
                case "updateEmitter":
                    engine.updateEmitter(payload.index, payload.patch);
                    break;
                case "setMuteGap":
                    engine.setMuteGap(payload.value);
                    break;
                case "setPermanentCrosses":
                    engine.setPermanentCrosses(payload.value);
                    break;
                case "setCrossesLossless":
                    engine.setCrossesLossless(payload.value);
                    break;
                case "setRegrowth":
                    engine.setRegrowth(payload.num, payload.den);
                    break;
                case "setBirthDecayRate":
                    engine.setBirthDecayRate(payload.value);
                    break;
                case "setLifetimeCap":
                    engine.setLifetimeCap(payload.num, payload.den);
                    break;
                case "setImpactDynamics":
                    engine.setImpactDynamics(payload.config);
                    break;
                case "tick":
                    result = engine.tick(payload.time);
                    break;
                case "stop":
                    engine.stop();
                    break;
                case "resetTimingState":
                    resetTimingState();
                    break;
                case "resetSystem":
                    engine.resetSystem();
                    break;
                case "fillGrid":
                    engine.fillGrid();
                    break;
                case "toggleCell":
                    toggleCell(payload);
                    break;
                default:
                    throw new Error(`Unknown physics worker operation: ${operation}`);
            }
        }

        self.postMessage({
            type: "response",
            requestId,
            result,
            snapshot: snapshot()
        });
    } catch (error) {
        self.postMessage({
            type: "error",
            requestId,
            message: error instanceof Error ? error.message : String(error)
        });
    }
}

self.addEventListener("message", (event) => {
    handleCall(event.data);
});
