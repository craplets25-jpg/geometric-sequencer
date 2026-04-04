export const MIDI_FAMILIES = ["kick", "snare", "hat", "strings", "dots"];
export const DIRECTION_ORDER = ["DR", "DL", "UR", "UL"];

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function resolveDirectionIndex(dx, dy) {
    if (dx > 0 && dy > 0) return 0;
    if (dx < 0 && dy > 0) return 1;
    if (dx > 0 && dy < 0) return 2;
    return 3;
}

export function resolveDirectionalNote(scaleNotes, directionMap, dx, dy) {
    const directionIndex = resolveDirectionIndex(dx, dy);
    const degree = directionMap?.[directionIndex] ?? 0;
    return scaleNotes?.[degree] ?? scaleNotes?.[0] ?? null;
}

export function durationFractionToMs(bpm, num, den) {
    const safeBpm = Math.max(20, Number(bpm) || 120);
    const safeNum = Math.max(1, Number(num) || 1);
    const safeDen = Math.max(1, Number(den) || 16);
    const quarterNoteMs = 60000 / safeBpm;
    return Math.round(quarterNoteMs * 4 * (safeNum / safeDen));
}

export function resolveFamilyOutputId(defaultOutputId, outputOverrides, family, availableOutputs = []) {
    const availableIds = new Set((availableOutputs || []).map((item) => item.id));
    const overrideId = outputOverrides?.[family] || null;
    if (overrideId && availableIds.has(overrideId)) {
        return overrideId;
    }
    if (defaultOutputId && availableIds.has(defaultOutputId)) {
        return defaultOutputId;
    }
    return null;
}

function resolveVoiceEndTimeSeconds(voice) {
    if (voice?.endTime != null) {
        return voice.endTime;
    }
    if (voice?.endTimeMs != null) {
        return voice.endTimeMs / 1000;
    }
    // No end time recorded; treat as indefinitely active.
    return Infinity;
}

export function pruneExpiredVoices(activeVoices, nowTimeSeconds) {
    if (!Number.isFinite(nowTimeSeconds)) {
        throw new TypeError("pruneExpiredVoices requires nowTimeSeconds to be a finite Tone time in seconds");
    }
    return (activeVoices || []).filter((voice) => {
        return resolveVoiceEndTimeSeconds(voice) > nowTimeSeconds;
    });
}

export function pickOldestVoice(activeVoices, limit) {
    if (!Array.isArray(activeVoices) || activeVoices.length < limit) {
        return null;
    }
    return activeVoices.reduce((oldest, voice) => {
        if (!oldest) return voice;
        return voice.sequence < oldest.sequence ? voice : oldest;
    }, null);
}

export function ccCacheKey(family, parameter, outputId, channel) {
    return `${family}:${parameter}:${outputId || "none"}:${channel}`;
}
