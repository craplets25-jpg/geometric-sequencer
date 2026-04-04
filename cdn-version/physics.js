function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

const STEPS_PER_BAR = 16;
const MIN_TRAVELER_LIFE = 0.001;
const DEFAULT_IMPACT_DYNAMICS = {
    freshnessWindow: 8,
    dotHardness: 60,
    hatAttackBias: 70,
    dotsBodyBias: 70,
    repeatDamping: 35
};

function gcd(a, b) {
    let left = Math.abs(a);
    let right = Math.abs(b);

    while (right !== 0) {
        const next = left % right;
        left = right;
        right = next;
    }

    return left || 1;
}

export function getQuantizedStepTiming(num, den, stepsPerBar = STEPS_PER_BAR) {
    if (num <= 0 || den <= 0) {
        return null;
    }

    const requestedSteps = (num / den) * stepsPerBar;
    const stepInterval = Math.max(1, Math.round(requestedSteps));
    const divisor = gcd(stepInterval, stepsPerBar);

    return {
        requestedSteps,
        stepInterval,
        gridNum: stepInterval / divisor,
        gridDen: stepsPerBar / divisor,
        isExact: Math.abs(requestedSteps - stepInterval) < 1e-9
    };
}

export class Traveler {
    constructor() {
        this.isActive = false;
        this.x = 0;
        this.y = 0;
        this.dx = 0;
        this.dy = 0;
        this.color = "";
        this.life = 0;
        this.decay = 0;
        this.pulseAge = 0;
        this.impactAge = 0;
        this.impactType = null;
        this.hasDampingStarted = false;
    }

    init(x, y, dx, dy, color, decay) {
        this.isActive = true;
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.color = color;
        this.life = 1;
        this.decay = decay;
        this.pulseAge = 0;
        this.impactAge = 0;
        this.impactType = null;
        this.hasDampingStarted = false;
    }

    deactivate() {
        this.isActive = false;
    }
}

export class PhysicsEngine {
    constructor(state, commit) {
        this.state = state;
        this.commit = commit;
        this.cols = state.grid.cols;
        this.rows = state.grid.rows;
        this.offsetV = state.grid.offV;
        this.offsetH = state.grid.offH;
        this.muteGap = state.muteGap;
        this.permanentCrosses = state.permanentCrosses;
        this.crossesLossless = state.crossesLossless;
        this.regrowthNum = state.regrowthNum;
        this.regrowthDen = state.regrowthDen;
        this.birthDecayRate = state.birthDecayRate;
        this.lifetimeCapNum = state.lifetimeCapNum;
        this.lifetimeCapDen = state.lifetimeCapDen;
        this.impactDynamics = { ...DEFAULT_IMPACT_DYNAMICS, ...(state.impactDynamics || {}) };
        this.gridVersion = 0;
        this.travelers = Array(150).fill(null).map(() => new Traveler());
        this.pulseCount = 0;
        this.grid = new Uint8Array(0);
        this.emitters = state.emitters.map((emitter, index) => ({
            ...emitter,
            stepInterval: 1,
            nextPulse: 1,
            color: index === 0 ? "#7dcfff" : "#bb9af7"
        }));
        this.regrowthStepInterval = null;
        this.nextRegrowthPulse = null;
        this.lifetimeCapStepInterval = null;
        this.resize(this.cols, this.rows);
        this.resetTimingPhases();
        this.refreshLifetimeCap();
    }

    syncGlobalsFromState() {
        this.muteGap = this.state.muteGap;
        this.permanentCrosses = this.state.permanentCrosses;
        this.crossesLossless = this.state.crossesLossless;
        this.regrowthNum = this.state.regrowthNum;
        this.regrowthDen = this.state.regrowthDen;
        this.birthDecayRate = this.state.birthDecayRate;
        this.impactDynamics = { ...DEFAULT_IMPACT_DYNAMICS, ...(this.state.impactDynamics || {}) };
        if (this.lifetimeCapNum !== this.state.lifetimeCapNum || this.lifetimeCapDen !== this.state.lifetimeCapDen) {
            this.lifetimeCapNum = this.state.lifetimeCapNum;
            this.lifetimeCapDen = this.state.lifetimeCapDen;
            this.refreshLifetimeCap();
        }
    }

    markGridDirty() {
        this.gridVersion++;
    }

    deactivateAllTravelers() {
        for (let i = 0; i < this.travelers.length; i++) {
            this.travelers[i].deactivate();
        }
    }

    resize(cols, rows) {
        this.cols = clamp(cols, 8, 32);
        this.rows = clamp(rows, 8, 32);
        this.state.grid.cols = this.cols;
        this.state.grid.rows = this.rows;
        this.createGrid();
        this.deactivateAllTravelers();
        this.emitters.forEach((emitter) => {
            emitter.x = clamp(emitter.x, 0, this.cols - 1);
            emitter.y = clamp(emitter.y, 0, this.rows - 1);
        });
    }

    setOffsets(v, h) {
        this.offsetV = clamp(v, 1, Math.floor(this.cols / 2) - 1);
        this.offsetH = clamp(h, 1, Math.floor(this.rows / 2) - 1);
        this.state.grid.offV = this.offsetV;
        this.state.grid.offH = this.offsetH;
        this.initPattern();
    }

    setMuteGap(value) {
        this.muteGap = value;
        this.state.muteGap = value;
    }

    setPermanentCrosses(value) {
        this.permanentCrosses = value;
        this.state.permanentCrosses = value;
    }

    setCrossesLossless(value) {
        this.crossesLossless = value;
        this.state.crossesLossless = value;
    }

    setRegrowth(num, den) {
        this.regrowthNum = num;
        this.regrowthDen = den;
        this.state.regrowthNum = num;
        this.state.regrowthDen = den;
        this.resetRegrowthPhase();
    }

    setBirthDecayRate(value) {
        this.birthDecayRate = Math.max(0, value);
        this.state.birthDecayRate = this.birthDecayRate;
    }

    setLifetimeCap(num, den) {
        this.lifetimeCapNum = num;
        this.lifetimeCapDen = den;
        this.state.lifetimeCapNum = num;
        this.state.lifetimeCapDen = den;
        this.refreshLifetimeCap();
    }

    setImpactDynamics(config) {
        const next = { ...DEFAULT_IMPACT_DYNAMICS, ...(config || {}) };
        this.impactDynamics = next;
        this.state.impactDynamics = { ...next };
    }

    getEmitter(index) {
        return this.emitters[index];
    }

    updateEmitter(index, patch) {
        const emitter = this.emitters[index];
        const emitterState = this.state.emitters[index];
        if (!emitter || !emitterState) return;

        if (patch.x !== undefined) {
            emitter.x = clamp(patch.x, 0, this.cols - 1);
            emitterState.x = emitter.x;
        }
        if (patch.y !== undefined) {
            emitter.y = clamp(patch.y, 0, this.rows - 1);
            emitterState.y = emitter.y;
        }
        if (patch.dx !== undefined) {
            emitter.dx = patch.dx;
            emitterState.dx = patch.dx;
        }
        if (patch.dy !== undefined) {
            emitter.dy = patch.dy;
            emitterState.dy = patch.dy;
        }
        if (patch.spawnNum !== undefined) {
            emitter.spawnNum = clamp(Math.round(patch.spawnNum), 1, 16);
            emitterState.spawnNum = emitter.spawnNum;
        }
        if (patch.spawnDen !== undefined) {
            emitter.spawnDen = clamp(Math.round(patch.spawnDen), 1, 16);
            emitterState.spawnDen = emitter.spawnDen;
        }
        if (patch.decayRate !== undefined) {
            emitter.decayRate = patch.decayRate;
            emitterState.decayRate = patch.decayRate;
        }
        this.resetEmitterPhase(index);
        this.commit();
    }

    getEmitterTiming(index) {
        const emitter = this.emitters[index];
        if (!emitter) return null;

        return getQuantizedStepTiming(emitter.spawnNum, emitter.spawnDen);
    }

    getRegrowthTiming() {
        return getQuantizedStepTiming(this.regrowthNum, this.regrowthDen);
    }

    getLifetimeCapTiming() {
        return getQuantizedStepTiming(this.lifetimeCapNum, this.lifetimeCapDen);
    }

    resetEmitterPhase(index) {
        const emitter = this.emitters[index];
        if (!emitter) return;

        const timing = getQuantizedStepTiming(emitter.spawnNum, emitter.spawnDen);
        emitter.stepInterval = timing ? timing.stepInterval : 1;
        emitter.nextPulse = this.pulseCount + 1;
    }

    resetRegrowthPhase() {
        const timing = getQuantizedStepTiming(this.regrowthNum, this.regrowthDen);
        this.regrowthStepInterval = timing ? timing.stepInterval : null;
        this.nextRegrowthPulse = timing ? this.pulseCount + timing.stepInterval : null;
    }

    refreshLifetimeCap() {
        const timing = this.getLifetimeCapTiming();
        this.lifetimeCapStepInterval = timing ? timing.stepInterval : null;
    }

    resetTimingPhases() {
        this.emitters.forEach((_, index) => {
            this.resetEmitterPhase(index);
        });
        this.resetRegrowthPhase();
    }

    getGridIndex(x, y) {
        return y * this.cols + x;
    }

    getCell(x, y) {
        return this.grid[this.getGridIndex(x, y)];
    }

    setCell(x, y, value) {
        this.grid[this.getGridIndex(x, y)] = value;
    }

    createGrid() {
        this.grid = new Uint8Array(this.cols * this.rows);
        this.initPattern();
        this.fillGrid();
    }

    initPattern() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.getCell(i, j) === 2) this.setCell(i, j, 1);
            }
        }

        const v1 = this.offsetV;
        const v2 = this.cols - 1 - this.offsetV;
        const h1 = this.offsetH;
        const h2 = this.rows - 1 - this.offsetH;

        for (let j = 0; j < this.rows; j++) {
            this.setCell(v1, j, 2);
            this.setCell(v2, j, 2);
        }
        for (let i = 0; i < this.cols; i++) {
            this.setCell(i, h1, 2);
            this.setCell(i, h2, 2);
        }

        this.markGridDirty();
    }

    clearGrid() {
        this.grid.fill(0);

        this.markGridDirty();
    }

    resetSystem() {
        this.clearGrid();
        this.deactivateAllTravelers();
        this.pulseCount = 0;
        this.initPattern();
        this.fillGrid();
        this.resetTimingPhases();
    }

    fillGrid() {
        let changed = false;

        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.getCell(i, j) === 0) {
                    this.setCell(i, j, 1);
                    changed = true;
                }
            }
        }

        if (changed) {
            this.markGridDirty();
        }
    }

    stop() {
        this.deactivateAllTravelers();
        this.pulseCount = 0;
        this.resetTimingPhases();
    }

    getTravelerBaseVelocity(traveler) {
        // Current velocity model: traveler-life-only mapping.
        // Collision type, rebound angle, and vector delta are not yet part of
        // velocity intensity; they are represented only by event type/context.
        return traveler.life * traveler.life * 127;
    }

    normalizeSlider(value) {
        return clamp((Number(value) || 0) / 100, 0, 1);
    }

    toMidiVelocity(value) {
        return clamp(Math.round(clamp(value, 0, 1) * 127), 1, 127);
    }

    buildCollisionControl(traveler, collisionType, wallType = null) {
        const lifeNorm = clamp(traveler.life || 0, 0, 1);
        const freshnessWindow = Math.max(1, Number(this.impactDynamics.freshnessWindow) || 8);
        const freshness = clamp(1 - ((traveler.pulseAge || 0) / freshnessWindow), 0, 1);
        const repeatDamping = this.normalizeSlider(this.impactDynamics.repeatDamping);
        const dampingFactor = traveler.hasDampingStarted ? (1 - repeatDamping) : 1;

        let baseHardness = 0.8;
        if (collisionType === "dot") {
            baseHardness = this.normalizeSlider(this.impactDynamics.dotHardness);
        } else if (collisionType === "kick") {
            baseHardness = wallType === "short" ? 0.95 : 0.85;
        } else if (collisionType === "strings") {
            baseHardness = 0.75;
        }

        const hardnessCV = clamp(baseHardness * dampingFactor, 0, 1);
        const transientCV = clamp((0.45 * freshness + 0.35 * hardnessCV + 0.2 * lifeNorm) * dampingFactor, 0, 1);
        const bodyCV = clamp((0.65 * lifeNorm + 0.2 * (1 - freshness) + 0.15 * (1 - hardnessCV)) * (0.7 + (0.3 * dampingFactor)), 0, 1);

        return { transientCV, bodyCV, hardnessCV };
    }

    buildCollisionVelocities(control) {
        const hatAttackBias = this.normalizeSlider(this.impactDynamics.hatAttackBias);
        const dotsBodyBias = this.normalizeSlider(this.impactDynamics.dotsBodyBias);

        const hat = this.toMidiVelocity((hatAttackBias * control.transientCV) + ((1 - hatAttackBias) * control.bodyCV));
        const dots = this.toMidiVelocity((dotsBodyBias * control.bodyCV) + ((1 - dotsBodyBias) * control.transientCV));
        const kick = this.toMidiVelocity((0.55 * control.transientCV) + (0.45 * control.bodyCV));
        const strings = this.toMidiVelocity((0.65 * control.bodyCV) + (0.35 * control.hardnessCV));

        return { hat, dots, kick, strings };
    }

    collisionPayload(traveler, collisionType, wallType = null) {
        const control = this.buildCollisionControl(traveler, collisionType, wallType);
        return {
            baseVelocity: this.getTravelerBaseVelocity(traveler),
            control,
            velocities: this.buildCollisionVelocities(control)
        };
    }

    markImpact(traveler, type, age) {
        traveler.impactAge = age;
        traveler.impactType = type;
    }

    applyCollisionLoss(traveler) {
        traveler.hasDampingStarted = true;
        traveler.life = Math.max(0, traveler.life - traveler.decay);
    }

    spawnTraveler(x, y, dx, dy, color, decay) {
        let candidate = null;
        let maxAge = -1;
        for (let i = 0; i < this.travelers.length; i++) {
            if (!this.travelers[i].isActive) {
                candidate = this.travelers[i];
                break;
            }
            if (this.travelers[i].pulseAge > maxAge) {
                maxAge = this.travelers[i].pulseAge;
                candidate = this.travelers[i];
            }
        }
        if (candidate) {
            candidate.init(x, y, dx, dy, color, decay);
        }
    }

    tick(time) {
        this.syncGlobalsFromState();
        this.pulseCount++;
        const events = [];
        let didMutateGrid = false;

        if (this.regrowthStepInterval !== null && this.nextRegrowthPulse !== null && this.pulseCount >= this.nextRegrowthPulse) {
            this.fillGrid();
            do {
                this.nextRegrowthPulse += this.regrowthStepInterval;
            } while (this.pulseCount >= this.nextRegrowthPulse);
        }
        this.emitters.forEach((emitter) => {
            if (this.pulseCount >= emitter.nextPulse) {
                this.spawnTraveler(emitter.x, emitter.y, emitter.dx, emitter.dy, emitter.color, emitter.decayRate);
                do {
                    emitter.nextPulse += emitter.stepInterval;
                } while (this.pulseCount >= emitter.nextPulse);
            }
        });

        for (let i = 0; i < this.travelers.length; i++) {
            const traveler = this.travelers[i];
            if (traveler.isActive && traveler.life <= MIN_TRAVELER_LIFE) {
                traveler.deactivate();
            }
            if (!traveler.isActive) continue;

            traveler.pulseAge++;
            if (this.birthDecayRate > 0) {
                traveler.life = Math.max(0, traveler.life - this.birthDecayRate);
            }
            if (traveler.life <= MIN_TRAVELER_LIFE) {
                traveler.deactivate();
                continue;
            }
            if (this.lifetimeCapStepInterval !== null && traveler.pulseAge > this.lifetimeCapStepInterval) {
                traveler.life = 0;
                traveler.deactivate();
                continue;
            }

            if (traveler.impactAge > 0) {
                traveler.impactAge--;
                if (traveler.impactAge === 0) {
                    traveler.impactType = null;
                }
            }

            let nextX = traveler.x + traveler.dx;
            let nextY = traveler.y + traveler.dy;

            if (nextX < 0 || nextX >= this.cols) {
                traveler.dx *= -1;
                nextX = traveler.x + traveler.dx;
                this.markImpact(traveler, "kick", 6);
                const payload = this.collisionPayload(traveler, "kick", "short");
                events.push({
                    type: "kick",
                    time,
                    wallType: "short",
                    ...payload
                });
            }

            if (nextY < 0 || nextY >= this.rows) {
                traveler.dy *= -1;
                nextY = traveler.y + traveler.dy;
                this.markImpact(traveler, "kick", 6);
                const payload = this.collisionPayload(traveler, "kick", "long");
                events.push({
                    type: "kick",
                    time,
                    wallType: "long",
                    ...payload
                });
            }

            traveler.x = nextX;
            traveler.y = nextY;

            if (traveler.x >= 0 && traveler.x < this.cols && traveler.y >= 0 && traveler.y < this.rows) {
                const cell = this.getCell(traveler.x, traveler.y);

                if (cell === 1) {
                    let isMuted = false;
                    if (this.muteGap > 1) {
                        const inset = this.muteGap;
                        const minX = inset;
                        const maxX = this.cols - 1 - inset;
                        const minY = inset;
                        const maxY = this.rows - 1 - inset;
                        const onVertical = (traveler.x === minX || traveler.x === maxX) && (traveler.y >= minY && traveler.y <= maxY);
                        const onHorizontal = (traveler.y === minY || traveler.y === maxY) && (traveler.x >= minX && traveler.x <= maxX);
                        if (onVertical || onHorizontal) {
                            isMuted = true;
                        }
                    }

                    events.push({
                        type: "dot",
                        time,
                        dx: traveler.dx,
                        dy: traveler.dy,
                        isMuted,
                        ...this.collisionPayload(traveler, "dot")
                    });

                    this.setCell(traveler.x, traveler.y, 0);
                    didMutateGrid = true;
                    this.markImpact(traveler, "dot", 5);
                    this.applyCollisionLoss(traveler);
                } else if (cell === 2) {
                    events.push({
                        type: "strings",
                        time,
                        dx: traveler.dx,
                        dy: traveler.dy,
                        ...this.collisionPayload(traveler, "strings")
                    });

                    if (!this.permanentCrosses) {
                        this.setCell(traveler.x, traveler.y, 0);
                        didMutateGrid = true;
                    }
                    this.markImpact(traveler, "strings", 7);
                    if (!this.crossesLossless) {
                        this.applyCollisionLoss(traveler);
                    }
                }
            }
        }

        if (didMutateGrid) {
            this.markGridDirty();
        }

        for (let i = 0; i < this.travelers.length; i++) {
            const traveler = this.travelers[i];
            if (traveler.isActive && traveler.life <= MIN_TRAVELER_LIFE) {
                traveler.deactivate();
            }
        }

        const mergedTravelers = new Map();
        for (let i = 0; i < this.travelers.length; i++) {
            const traveler = this.travelers[i];
            if (!traveler.isActive) continue;

            const vectorKey = `${traveler.x},${traveler.y},${traveler.dx},${traveler.dy}`;
            if (!mergedTravelers.has(vectorKey)) {
                mergedTravelers.set(vectorKey, traveler);
            } else {
                const existing = mergedTravelers.get(vectorKey);
                existing.life = Math.max(existing.life, traveler.life);
                existing.pulseAge = Math.min(existing.pulseAge, traveler.pulseAge);
                traveler.deactivate();
            }
        }

        const uniqueEvents = [];
        const seenEvents = new Set();

        events.forEach((event) => {
            const eventKey = event.type === "kick" || event.type === "hat"
                ? event.type
                : `${event.type}:${event.dx || 0}:${event.dy || 0}`;

            if (!seenEvents.has(eventKey)) {
                seenEvents.add(eventKey);
                uniqueEvents.push(event);
            } else {
                const existing = uniqueEvents.find((candidate) => {
                    const candidateKey = candidate.type === "kick" || candidate.type === "hat"
                        ? candidate.type
                        : `${candidate.type}:${candidate.dx || 0}:${candidate.dy || 0}`;
                    return candidateKey === eventKey;
                });
                if (existing) {
                    existing.baseVelocity = Math.max(existing.baseVelocity, event.baseVelocity);
                    if (existing.control && event.control) {
                        existing.control.transientCV = Math.max(existing.control.transientCV, event.control.transientCV);
                        existing.control.bodyCV = Math.max(existing.control.bodyCV, event.control.bodyCV);
                        existing.control.hardnessCV = Math.max(existing.control.hardnessCV, event.control.hardnessCV);
                    }
                    if (existing.velocities && event.velocities) {
                        existing.velocities.hat = Math.max(existing.velocities.hat || 1, event.velocities.hat || 1);
                        existing.velocities.dots = Math.max(existing.velocities.dots || 1, event.velocities.dots || 1);
                        existing.velocities.kick = Math.max(existing.velocities.kick || 1, event.velocities.kick || 1);
                        existing.velocities.strings = Math.max(existing.velocities.strings || 1, event.velocities.strings || 1);
                    }
                }
            }
        });

        return {
            pulseCount: this.pulseCount,
            events: uniqueEvents
        };
    }

    clickGrid(clientX, clientY, button, canvas) {
        const cellSize = Math.min(canvas.width / this.cols, canvas.height / this.rows);
        const gridW = this.cols * cellSize;
        const gridH = this.rows * cellSize;
        const offX = (canvas.width - gridW) / 2;
        const offY = (canvas.height - gridH) / 2;
        const rect = canvas.getBoundingClientRect();
        const mx = (clientX - rect.left) * (canvas.width / rect.width);
        const my = (clientY - rect.top) * (canvas.height / rect.height);
        const gx = Math.floor((mx - offX) / cellSize);
        const gy = Math.floor((my - offY) / cellSize);

        if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return;

        const current = this.getCell(gx, gy);
        if (button === "right") {
            this.setCell(gx, gy, current === 2 ? 0 : 2);
        } else {
            this.setCell(gx, gy, current === 1 ? 0 : 1);
        }

        this.markGridDirty();
    }
}
