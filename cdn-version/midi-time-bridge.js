export function toneTimeToWebMidiTime(toneTimeSeconds) {
    const delayMs = Math.max(0, (toneTimeSeconds - Tone.immediate()) * 1000);
    return delayMs > 0 ? `+${delayMs}` : WebMidi.time;
}

export function toneTimeWithOffsetToWebMidiTime(toneTimeSeconds, offsetSeconds = 0) {
    return toneTimeToWebMidiTime(toneTimeSeconds + offsetSeconds);
}
