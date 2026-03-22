export class BaseView {
    constructor(root, actions = {}) {
        this.root = root;
        this.actions = actions;
        this.refs = {};
    }

    bind() {}

    shouldUpdate(_state, _prevState) {
        return true;
    }

    render(_state, _prevState) {}
}
