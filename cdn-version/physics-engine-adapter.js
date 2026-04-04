import { PhysicsEngine } from "./physics.js";

function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
}

export class PhysicsEngineAdapter {
    constructor(state) {
        this.engine = new PhysicsEngine(cloneState(state), () => {});
    }

    syncFromState(state) {
        this.engine = new PhysicsEngine(cloneState(state), () => {});
    }

    updateEmitter(index, patch) {
        this.engine.updateEmitter(index, patch);
    }

    setMuteGap(value) {
        this.engine.setMuteGap(value);
    }

    setPermanentCrosses(value) {
        this.engine.setPermanentCrosses(value);
    }

    setCrossesLossless(value) {
        this.engine.setCrossesLossless(value);
    }

    setRegrowth(num, den) {
        this.engine.setRegrowth(num, den);
    }

    setBirthDecayRate(value) {
        this.engine.setBirthDecayRate(value);
    }

    setLifetimeCap(num, den) {
        this.engine.setLifetimeCap(num, den);
    }

    setDecayCurveShape(value) {
        this.engine.setDecayCurveShape(value);
    }

    tick(time) {
        return this.engine.tick(time);
    }

    stop() {
        this.engine.stop();
    }

    resetTimingState() {
        this.engine.pulseCount = 0;
        this.engine.resetTimingPhases();
    }

    resetSystem() {
        this.engine.resetSystem();
    }

    fillGrid() {
        this.engine.fillGrid();
    }

    getGridIndex(x, y) {
        return this.engine.getGridIndex(x, y);
    }

    getCell(x, y) {
        return this.engine.getCell(x, y);
    }

    clickGrid(clientX, clientY, button, canvas) {
        this.engine.clickGrid(clientX, clientY, button, canvas);
    }

    get cols() {
        return this.engine.cols;
    }

    get rows() {
        return this.engine.rows;
    }

    get offsetV() {
        return this.engine.offsetV;
    }

    get offsetH() {
        return this.engine.offsetH;
    }

    get muteGap() {
        return this.engine.muteGap;
    }

    get permanentCrosses() {
        return this.engine.permanentCrosses;
    }

    get crossesLossless() {
        return this.engine.crossesLossless;
    }

    get regrowthNum() {
        return this.engine.regrowthNum;
    }

    get regrowthDen() {
        return this.engine.regrowthDen;
    }

    get birthDecayRate() {
        return this.engine.birthDecayRate;
    }

    get lifetimeCapNum() {
        return this.engine.lifetimeCapNum;
    }

    get lifetimeCapDen() {
        return this.engine.lifetimeCapDen;
    }

    get gridVersion() {
        return this.engine.gridVersion;
    }

    get pulseCount() {
        return this.engine.pulseCount;
    }

    get grid() {
        return this.engine.grid;
    }

    get emitters() {
        return this.engine.emitters;
    }

    get travelers() {
        return this.engine.travelers;
    }
}
