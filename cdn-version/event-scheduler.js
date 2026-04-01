export class EventScheduler {
    constructor() {
        this.queue = [];
        this.queueHead = 0;
    }

    findInsertIndex(time) {
        let low = this.queueHead;
        let high = this.queue.length;

        while (low < high) {
            const mid = (low + high) >> 1;
            if (this.queue[mid].time <= time) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }

        return low;
    }

    primeFromStep(stepResult) {
        if (!stepResult || !Array.isArray(stepResult.events) || stepResult.events.length === 0) {
            return;
        }

        stepResult.events.forEach((event) => {
            const scheduledEvent = { ...event, time: event.time };
            const insertIndex = this.findInsertIndex(scheduledEvent.time);
            this.queue.splice(insertIndex, 0, scheduledEvent);
        });
    }

    drainEventsAt(time) {
        const drained = [];
        while (this.queueHead < this.queue.length && this.queue[this.queueHead].time <= time) {
            drained.push(this.queue[this.queueHead]);
            this.queueHead++;
        }

        if (this.queueHead > 0 && this.queueHead > (this.queue.length >> 1)) {
            this.queue = this.queue.slice(this.queueHead);
            this.queueHead = 0;
        }

        return drained;
    }

    clear() {
        this.queue.length = 0;
        this.queueHead = 0;
    }

    getStats() {
        return {
            queued: Math.max(0, this.queue.length - this.queueHead),
            totalSlots: this.queue.length
        };
    }
}
