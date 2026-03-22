function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

const STEPS_PER_BAR = 16;
const MIN_TRAVELER_LIFE = 0.14;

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
    constructor(x, y, dx, dy, color, decay) {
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
        this.lifetimeCapNum = state.lifetimeCapNum;
        this.lifetimeCapDen = state.lifetimeCapDen;
        this.travelers = [];
        this.pulseCount = 0;
        this.grid = [];
        this.emitters = state.emitters.map((emitter, index) => ({
            ...emitter,
            stepInterval: 1,
            nextPulse: 1,
            color: index === 0 ? "#7dcfff" : "#bb9af7"
        }));
        this.regrowthStepInterval = null;
        this.nextRegrowthPulse = null;
        this.lifetimeCapStepInterval = STEPS_PER_BAR;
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
        if (this.lifetimeCapNum !== this.state.lifetimeCapNum || this.lifetimeCapDen !== this.state.lifetimeCapDen) {
            this.lifetimeCapNum = this.state.lifetimeCapNum;
            this.lifetimeCapDen = this.state.lifetimeCapDen;
            this.refreshLifetimeCap();
        }
    }

    resize(cols, rows) {
        this.cols = clamp(cols, 8, 32);
        this.rows = clamp(rows, 8, 32);
        this.state.grid.cols = this.cols;
        this.state.grid.rows = this.rows;
        this.createGrid();
        this.travelers = [];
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

    setLifetimeCap(num, den) {
        this.lifetimeCapNum = num;
        this.lifetimeCapDen = den;
        this.state.lifetimeCapNum = num;
        this.state.lifetimeCapDen = den;
        this.refreshLifetimeCap();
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
        this.lifetimeCapStepInterval = timing ? timing.stepInterval : STEPS_PER_BAR;
    }

    resetTimingPhases() {
        this.emitters.forEach((_, index) => {
            this.resetEmitterPhase(index);
        });
        this.resetRegrowthPhase();
    }

    createGrid() {
        this.grid = [];
        for (let i = 0; i < this.cols; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this.rows; j++) {
                this.grid[i][j] = 0;
            }
        }
        this.initPattern();
        this.fillGrid();
    }

    initPattern() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.grid[i][j] === 2) this.grid[i][j] = 1;
            }
        }

        const v1 = this.offsetV;
        const v2 = this.cols - 1 - this.offsetV;
        const h1 = this.offsetH;
        const h2 = this.rows - 1 - this.offsetH;

        for (let j = 0; j < this.rows; j++) {
            this.grid[v1][j] = 2;
            this.grid[v2][j] = 2;
        }
        for (let i = 0; i < this.cols; i++) {
            this.grid[i][h1] = 2;
            this.grid[i][h2] = 2;
        }
    }

    clearGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                this.grid[i][j] = 0;
            }
        }
    }

    resetSystem() {
        this.clearGrid();
        this.travelers = [];
        this.pulseCount = 0;
        this.initPattern();
        this.fillGrid();
        this.resetTimingPhases();
    }

    fillGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.grid[i][j] === 0) {
                    this.grid[i][j] = 1;
                }
            }
        }
    }

    stop() {
        this.travelers = [];
        this.pulseCount = 0;
        this.resetTimingPhases();
    }

    getTravelerBaseVelocity(traveler) {
        return traveler.life * traveler.life * 127;
    }

    markImpact(traveler, type, age) {
        traveler.impactAge = age;
        traveler.impactType = type;
    }

    applyCollisionLoss(traveler) {
        traveler.hasDampingStarted = true;
        traveler.life = Math.max(0, traveler.life - traveler.decay);
    }

    tick(time) {
        this.syncGlobalsFromState();
        this.pulseCount++;
        const events = [];

        if (this.regrowthStepInterval !== null && this.nextRegrowthPulse !== null && this.pulseCount >= this.nextRegrowthPulse) {
            this.fillGrid();
            do {
                this.nextRegrowthPulse += this.regrowthStepInterval;
            } while (this.pulseCount >= this.nextRegrowthPulse);
        }

        while (this.travelers.length > 150) {
            this.travelers.shift();
        }

        this.emitters.forEach((emitter) => {
            if (this.pulseCount >= emitter.nextPulse) {
                this.travelers.push(
                    new Traveler(emitter.x, emitter.y, emitter.dx, emitter.dy, emitter.color, emitter.decayRate)
                );
                do {
                    emitter.nextPulse += emitter.stepInterval;
                } while (this.pulseCount >= emitter.nextPulse);
            }
        });

        this.travelers = this.travelers.filter((traveler) => traveler.life > MIN_TRAVELER_LIFE);

        this.travelers.forEach((traveler) => {
            traveler.pulseAge++;
            if (traveler.pulseAge > this.lifetimeCapStepInterval) {
                traveler.life = 0;
                return;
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
                events.push({
                    type: "kick",
                    time,
                    baseVelocity: this.getTravelerBaseVelocity(traveler),
                    wallType: "short"
                });
            }

            if (nextY < 0 || nextY >= this.rows) {
                traveler.dy *= -1;
                nextY = traveler.y + traveler.dy;
                this.markImpact(traveler, "kick", 6);
                events.push({
                    type: "kick",
                    time,
                    baseVelocity: this.getTravelerBaseVelocity(traveler),
                    wallType: "long"
                });
            }

            traveler.x = nextX;
            traveler.y = nextY;

            if (traveler.x >= 0 && traveler.x < this.cols && traveler.y >= 0 && traveler.y < this.rows) {
                const cell = this.grid[traveler.x][traveler.y];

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
                        baseVelocity: this.getTravelerBaseVelocity(traveler)
                    });

                    this.grid[traveler.x][traveler.y] = 0;
                    this.markImpact(traveler, "dot", 5);
                    this.applyCollisionLoss(traveler);
                } else if (cell === 2) {
                    events.push({
                        type: "strings",
                        time,
                        dx: traveler.dx,
                        dy: traveler.dy,
                        noteMode: Math.abs(traveler.x + traveler.y) % 7,
                        baseVelocity: this.getTravelerBaseVelocity(traveler)
                    });

                    if (!this.permanentCrosses) {
                        this.grid[traveler.x][traveler.y] = 0;
                    }
                    this.markImpact(traveler, "strings", 7);
                    if (!this.crossesLossless) {
                        this.applyCollisionLoss(traveler);
                    }
                }
            }
        });

        this.travelers = this.travelers.filter((traveler) => traveler.life > MIN_TRAVELER_LIFE);

        return {
            pulseCount: this.pulseCount,
            events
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

        const current = this.grid[gx][gy];
        if (button === "right") {
            this.grid[gx][gy] = current === 2 ? 0 : 2;
        } else {
            this.grid[gx][gy] = current === 1 ? 0 : 1;
        }
    }
}
