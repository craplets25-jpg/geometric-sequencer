export class EventScheduler {
    constructor() {
        this.queue = [];
    }

    primeFromStep(stepResult) {
        if (!stepResult || !Array.isArray(stepResult.events) || stepResult.events.length === 0) {
            return;
        }

        stepResult.events.forEach((event) => {
            this.queue.push({ ...event, time: event.time });
        });

        this.queue.sort((left, right) => left.time - right.time);
    }

    drainEventsAt(time) {
        const drained = [];
        while (this.queue.length > 0 && this.queue[0].time <= time) {
            drained.push(this.queue.shift());
        }
        return drained;
    }

    clear() {
        this.queue.length = 0;
    }
}
