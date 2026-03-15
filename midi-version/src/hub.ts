import eventMap from 'event-map';
import { generate as uuid } from 'shortid';
import deepMixin from 'mixin-deep';
import deepExtend from 'deep-extend';
import { set as setObjectPath } from 'object-path';

export interface GlobalState {
    playing: boolean;
    bpm: number;
    grid: {
        cols: number;
        rows: number;
        offV: number;
        offH: number;
    };
    emitters: {
        x: number;
        y: number;
        dx: number;
        dy: number;
        spawnNum: number;
        spawnDen: number;
        decayRate: number;
    }[];
    midi: {
        selectedPortId: number | null;
        availablePorts: { id: number; name: string }[];
        channels: { kick: number; hat: number; strings: number; dots: number };
        velocities: { kick: number; hat: number; strings: number; dots: number };
        durationMs: number;
    };
    scaleParams: {
        scaleType: string;
        octaveOffset: number;
        directionMap: number[];
    };
    muteGap: number;
    permanentCrosses: boolean;
    regrowthNum: number;
    regrowthDen: number;
    gridData: {
        dots: Record<string, boolean>;     // "x,y" => true
        crosses: Record<string, boolean>;  // "x,y" => true
    };
    activeCollisions: { type: string; baseVelocity: number; chDelay: number; noteMode: any }[];
    tickCount: number; // Used to force views to render on tick
}

export const INITIAL_STATE: GlobalState = {
    playing: false,
    bpm: 120,
    grid: { cols: 24, rows: 16, offV: 4, offH: 2 },
    emitters: [
        { x: 2, y: 2, dx: 1, dy: 1, spawnNum: 1, spawnDen: 2, decayRate: 0.00936 },
        { x: 14, y: 2, dx: 1, dy: 1, spawnNum: 1, spawnDen: 2, decayRate: 0.00936 }
    ],
    midi: {
        selectedPortId: null,
        availablePorts: [],
        channels: { kick: 9, hat: 9, strings: 0, dots: 1 },
        velocities: { kick: 100, hat: 70, strings: 90, dots: 90 },
        durationMs: 100
    },
    scaleParams: { scaleType: 'minor', octaveOffset: 0, directionMap: [0, 2, 4, 6] },
    muteGap: 0,
    permanentCrosses: false,
    regrowthNum: 0,
    regrowthDen: 4,
    gridData: { dots: {}, crosses: {} },
    activeCollisions: [],
    tickCount: 0
};

export interface AppOptions {
    debug?: boolean;
    immutable?: boolean;
}

export function createApp(options: AppOptions = {}, initialState: GlobalState = INITIAL_STATE) {
    const DEBUG = !!options.debug;
    const IMMUTABLE = !!options.immutable;
    const removeEventsMap: Record<string, Function> = {};
    const uuidMap: Record<string, any> = {};

    const findUuid = (view: any) => {
        for (const key in uuidMap) {
            if (uuidMap[key] === view) return key;
        }
        return undefined;
    };

    const views: any[] = [];
    let stateIsDirty = true;
    
    const app = {
        lastState: {} as GlobalState,
        state: {} as GlobalState,
        views,
        set,
        setDeep,
        onStart,
        onStop,
        addView,
        removeView,
        render
    };

    const getNextState = (changes?: any): GlobalState => {
        if (!changes) return (IMMUTABLE ? deepExtend : deepMixin)({}, app.state);
        return (IMMUTABLE ? deepExtend : deepMixin)({}, app.state, changes);
    };

    // initialize
    app.lastState = getNextState(initialState);
    app.state = getNextState(initialState);

    function setDeep(pattern: string, value: any, cb: (state: GlobalState) => void = () => {}) {
        let before: number = 0;
        if (DEBUG) before = performance.now();
        const nextState = getNextState();
        setObjectPath(nextState, pattern, value);
        app.state = nextState;
        stateIsDirty = true;
        if (DEBUG) console.log(`set deep took ${performance.now() - before}ms`);
        cb(app.state);
    }

    function set(changes: any, cb: (state: GlobalState) => void = () => {}) {
        let before: number = 0;
        if (DEBUG) before = performance.now();
        const nextState = getNextState(changes);
        app.state = nextState;
        stateIsDirty = true;
        if (DEBUG) console.log(`set took ${performance.now() - before}ms`);
        cb(app.state);
    }

    function addView(view: any) {
        if (Array.isArray(view)) {
            view.forEach(addView);
            return app;
        }
        if (views.indexOf(view) !== -1) throw new Error(`View already exists`);

        const id = uuid();
        uuidMap[id] = view;

        const events: any = {};
        if (view.events) {
            for (const prop in view.events) {
                events[prop] = (event: any) => view.events[prop](event, app.state, app.lastState);
            }
            if (Object.keys(events).length) {
                removeEventsMap[id] = view.domElement ? eventMap(view.domElement, events) : eventMap(events);
            }
        }

        views.push(view);
        return app;
    }

    function removeView(view: any) {
        const index = views.indexOf(view);
        const id = findUuid(view);
        if (index === -1) throw new Error(`View does not exist`);
        if (!id) throw new Error(`View uuid not found`);

        const removeEvents = removeEventsMap[id];
        if (removeEvents) removeEvents();
        if (view.remove) view.remove();
        views.splice(index, 1);
        return app;
    }

    function onStart() {
        for (const view of views) {
            if (view.onStart) view.onStart(app.state, app.lastState);
        }
    }

    function onStop() {
        for (const view of views) {
            if (view.onStop) view.onStop(app.state, app.lastState);
        }
    }

    function render() {
        if (!stateIsDirty) return;
        for (let i = 0; i < views.length; i++) {
            const view = views[i];
            if (!view.shouldComponentUpdate || view.shouldComponentUpdate(app.state, app.lastState)) {
                view.render(app.state, app.lastState);
            }
        }
        stateIsDirty = false;
        app.lastState = (IMMUTABLE ? deepExtend : deepMixin)({}, app.state);
    }

    return app;
}

export const hub = createApp({ immutable: true });
