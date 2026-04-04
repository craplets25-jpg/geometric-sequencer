function cloneEmitter(emitter) {
    return {
        x: emitter.x,
        y: emitter.y,
        dx: emitter.dx,
        dy: emitter.dy,
        color: emitter.color,
        decayRate: emitter.decayRate,
        spawnNum: emitter.spawnNum,
        spawnDen: emitter.spawnDen,
        stepInterval: emitter.stepInterval ?? 1,
        nextPulse: emitter.nextPulse ?? 1
    };
}

function cloneTraveler(traveler) {
    return {
        isActive: traveler.isActive ?? false,
        x: traveler.x ?? 0,
        y: traveler.y ?? 0,
        dx: traveler.dx ?? 0,
        dy: traveler.dy ?? 0,
        color: traveler.color ?? "",
        life: traveler.life ?? 0,
        decay: traveler.decay ?? 0,
        pulseAge: traveler.pulseAge ?? 0,
        impactAge: traveler.impactAge ?? 0,
        impactType: traveler.impactType ?? null,
        hasDampingStarted: traveler.hasDampingStarted ?? false
    };
}

export class PhysicsWorkerProxy {
    constructor(state) {
        this.worker = new Worker(new URL("./physics-worker.js", import.meta.url), { type: "module" });
        this.nextRequestId = 1;
        this.pending = new Map();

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
        this.impactDynamics = { ...(state.impactDynamics || {}) };
        this.gridVersion = 0;
        this.pulseCount = 0;
        this.grid = new Uint8Array(state.grid.cols * state.grid.rows);
        this.emitters = state.emitters.map((emitter, index) => ({
            ...cloneEmitter(emitter),
            color: index === 0 ? "#7dcfff" : "#bb9af7"
        }));
        this.travelers = Array.from({ length: 150 }, () => cloneTraveler({}));

        this.worker.addEventListener("message", (event) => {
            const message = event.data;
            const pending = this.pending.get(message.requestId);
            if (!pending) return;

            if (message.type === "error") {
                this.pending.delete(message.requestId);
                pending.reject(new Error(message.message));
                return;
            }

            if (message.snapshot) {
                this.applySnapshot(message.snapshot);
            }

            this.pending.delete(message.requestId);
            pending.resolve(message.result ?? null);
        });

        this.ready = this.call("init", { state });
    }

    applySnapshot(snapshot) {
        this.cols = snapshot.cols;
        this.rows = snapshot.rows;
        this.offsetV = snapshot.offsetV;
        this.offsetH = snapshot.offsetH;
        this.muteGap = snapshot.muteGap;
        this.permanentCrosses = snapshot.permanentCrosses;
        this.crossesLossless = snapshot.crossesLossless;
        this.regrowthNum = snapshot.regrowthNum;
        this.regrowthDen = snapshot.regrowthDen;
        this.birthDecayRate = snapshot.birthDecayRate;
        this.lifetimeCapNum = snapshot.lifetimeCapNum;
        this.lifetimeCapDen = snapshot.lifetimeCapDen;
        this.impactDynamics = { ...(snapshot.impactDynamics || {}) };
        this.gridVersion = snapshot.gridVersion;
        this.pulseCount = snapshot.pulseCount;
        this.grid = Uint8Array.from(snapshot.grid);
        this.emitters = snapshot.emitters.map(cloneEmitter);
        this.travelers = snapshot.travelers.map(cloneTraveler);
    }

    call(operation, payload = {}) {
        const requestId = this.nextRequestId++;
        const promise = new Promise((resolve, reject) => {
            this.pending.set(requestId, { resolve, reject });
        });

        this.worker.postMessage({ requestId, operation, payload });
        return promise;
    }

    async syncFromState(state) {
        await this.ready;
        return this.call("syncFromState", { state });
    }

    updateEmitter(index, patch) {
        return this.call("updateEmitter", { index, patch });
    }

    setMuteGap(value) {
        return this.call("setMuteGap", { value });
    }

    setPermanentCrosses(value) {
        return this.call("setPermanentCrosses", { value });
    }

    setCrossesLossless(value) {
        return this.call("setCrossesLossless", { value });
    }

    setRegrowth(num, den) {
        return this.call("setRegrowth", { num, den });
    }

    setBirthDecayRate(value) {
        return this.call("setBirthDecayRate", { value });
    }

    setLifetimeCap(num, den) {
        return this.call("setLifetimeCap", { num, den });
    }

    setImpactDynamics(config) {
        return this.call("setImpactDynamics", { config });
    }

    tick(time) {
        return this.call("tick", { time });
    }

    stop() {
        return this.call("stop");
    }

    resetTimingState() {
        return this.call("resetTimingState");
    }

    resetSystem() {
        return this.call("resetSystem");
    }

    fillGrid() {
        return this.call("fillGrid");
    }

    getGridIndex(x, y) {
        return y * this.cols + x;
    }

    getCell(x, y) {
        return this.grid[this.getGridIndex(x, y)];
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

        if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) {
            return Promise.resolve();
        }

        return this.call("toggleCell", { x: gx, y: gy, button });
    }
}
