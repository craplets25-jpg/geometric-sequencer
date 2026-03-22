export function resolveDirectionSlot(dx, dy) {
    if (dx > 0 && dy > 0) return 0; // DR
    if (dx < 0 && dy > 0) return 1; // DL
    if (dx > 0 && dy < 0) return 2; // UR
    return 3; // UL
}

export function durationFractionToMs(num, den, bpm) {
    const safeBpm = Math.max(20, Number.isFinite(bpm) ? bpm : 120);
    const safeNum = Math.max(1, Number.isFinite(num) ? num : 1);
    const safeDen = Math.max(1, Number.isFinite(den) ? den : 16);
    const quarterMs = 60000 / safeBpm;
    return quarterMs * (4 * safeNum / safeDen);
}

export function resolveFamilyOutputId(defaultOutputId, overrideOutputId) {
    return overrideOutputId || defaultOutputId || null;
}

export function pickOldestActiveVoice(voices) {
    if (!voices.length) return null;
    return voices.reduce((oldest, candidate) => (candidate.startedAt <= oldest.startedAt ? candidate : oldest));
}

export function shouldSendCC(lastSentCache, cacheKey, ccValue) {
    return lastSentCache.get(cacheKey) !== ccValue;
}
