export function sendClockTick(output, time, isFirst) {
    if (!output) return;

    const startDelay = time - Tone.now() + Tone.context.lookAhead;
    const sixteenth = Tone.Time("16n").toSeconds();

    for (let i = 0; i < 6; i++) {
        const tickDelay = startDelay + (sixteenth / 6) * i;
        const when = `+${Math.max(0, tickDelay * 1000)}`;
        if (i === 0 && isFirst) {
            output.sendStart({ time: when });
        }
        output.sendClock({ time: when });
    }
}

export function sendClockStop(output) {
    if (output) {
        output.sendStop();
    }
}

export class MidiClockReceiver {
    constructor(onTick, onStart, onStop, onBpmChange) {
        this.onTick = onTick;
        this.onStart = onStart;
        this.onStop = onStop;
        this.onBpmChange = onBpmChange;
        this.clockCount = 0;
        this.lastEighthAt = null;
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
            this.onStop();
        });

        this.input.addListener("clock", "all", (event) => {
            if (this.clockCount % 6 === 0) {
                this.onTick();
            }

            if (this.clockCount % 12 === 0) {
                if (this.lastEighthAt !== null) {
                    const eighthMs = event.timestamp - this.lastEighthAt;
                    const bpm = 60000 / (eighthMs * 2);
                    if (Number.isFinite(bpm) && bpm > 0) {
                        this.onBpmChange(Math.round(bpm));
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
    }
}
