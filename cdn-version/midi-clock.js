function sendClockTick(output, time, bpm, isFirst) {
    if (!output) return;

    const sixteenth = 60 / Math.max(1, bpm || Tone.Transport.bpm.value) / 4;
    const baseDelayMs = Math.max(0, (time - Tone.immediate()) * 1000);

    for (let i = 0; i < 6; i++) {
        const tickDelayMs = baseDelayMs + ((sixteenth / 6) * i * 1000);
        const when = `+${Math.max(0, tickDelayMs)}`;
        if (i === 0 && isFirst) {
            output.sendStart({ time: when });
        }
        output.sendClock({ time: when });
    }
}

function sendClockStop(output) {
    if (output) {
        output.sendStop();
    }
}

class MidiClockReceiver {
    constructor(onTick, onStart, onStop, onBpmChange) {
        this.onTick = onTick;
        this.onStart = onStart;
        this.onStop = onStop;
        this.onBpmChange = onBpmChange;
        this.clockCount = 0;
        this.lastEighthAt = null;
        this.bpmSamples = [];
        this.input = null;
    }

    attach(input) {
        this.detach();
        this.input = input;

        this.input.addListener("start", "all", () => {
            this.clockCount = 0;
            this.lastEighthAt = null;
            this.onStart();
        });

        this.input.addListener("stop", "all", () => {
            this.clockCount = 0;
            this.lastEighthAt = null;
            this.bpmSamples = [];
            this.onStop();
        });

        this.input.addListener("clock", "all", (event) => {
            if (this.clockCount % 6 === 0) {
                this.onTick({ timestamp: event.timestamp, clockCount: this.clockCount });
            }

            if (this.clockCount % 12 === 0) {
                if (this.lastEighthAt !== null) {
                    const eighthMs = event.timestamp - this.lastEighthAt;
                    const bpm = 60000 / (eighthMs * 2);
                    if (Number.isFinite(bpm) && bpm > 0) {
                        this.bpmSamples.push(bpm);
                        if (this.bpmSamples.length > 8) {
                            this.bpmSamples.shift();
                        }
                        const smoothed = this.bpmSamples.reduce((sum, sample) => sum + sample, 0) / this.bpmSamples.length;
                        this.onBpmChange(Math.round(smoothed));
                    }
                }
                this.lastEighthAt = event.timestamp;
            }

            this.clockCount++;
        });
    }

    detach() {
        if (this.input) {
            this.input.removeListener("start", "all");
            this.input.removeListener("stop", "all");
            this.input.removeListener("clock", "all");
            this.input = null;
        }

        this.clockCount = 0;
        this.lastEighthAt = null;
        this.bpmSamples = [];
    }
}

export const MidiClockManager = {
    sendTick: sendClockTick,
    sendStop: sendClockStop,
    Receiver: MidiClockReceiver
};
