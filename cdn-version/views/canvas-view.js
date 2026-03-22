import { BaseView } from "./base-view.js";

export class CanvasView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.canvas = this.query("#main-canvas");
    }

    bind() {
        this.canvas.addEventListener("click", (event) => {
            this.callbacks.onCanvasPrimary(event);
        });

        this.canvas.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            this.callbacks.onCanvasSecondary(event);
        });
    }
}
