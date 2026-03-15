import { EventEmitter } from 'events';
import type { GlobalState } from '../hub';

export const getDOM = (dom: string | HTMLElement): HTMLElement | null =>
    typeof dom === 'string' ? document.querySelector(dom) : dom;

export abstract class View extends EventEmitter {
    public domElement: HTMLElement | null;
    public events?: Record<string, (event: any, state: GlobalState, lastState: GlobalState) => void>;
    public __removeEventListeners?: Function;

    constructor(domElement: string | HTMLElement) {
        super();
        this.domElement = getDOM(domElement);
    }

    set visible(val: boolean) {
        if (!this.domElement) return;
        if (val !== this.visible) {
            this.domElement.classList[val ? 'remove' : 'add']('hidden');
        }
    }

    get visible(): boolean {
        if (!this.domElement) return false;
        return !this.domElement.classList.contains('hidden');
    }

    protected _setEventMap(map: Record<string, (event: any, state: GlobalState, lastState: GlobalState) => void>) {
        this.events = map;
    }

    shouldComponentUpdate(_state: GlobalState, _lastState: GlobalState): boolean {
        return true;
    }

    render(_state: GlobalState, _lastState: GlobalState): this {
        return this;
    }

    removeEventListeners() {
        if (this.__removeEventListeners) {
            this.__removeEventListeners();
        }
    }

    remove() {
        this.removeEventListeners();
        if (this.domElement && this.domElement.parentElement) {
            this.domElement.parentElement.removeChild(this.domElement);
        }
    }
}
