export class BaseView {
    constructor(root, callbacks = {}) {
        this.root = root;
        this.callbacks = callbacks;
        this.refs = {};
    }

    query(selector) {
        return this.root.querySelector(selector);
    }

    bind() {}

    shouldUpdate() {
        return true;
    }

    render() {}
}
