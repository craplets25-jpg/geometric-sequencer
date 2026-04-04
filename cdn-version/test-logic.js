import assert from "node:assert/strict";
import {
    ccCacheKey,
    durationFractionToMs,
    pickOldestVoice,
    pruneExpiredVoices,
    resolveDirectionalNote,
    resolveDirectionIndex,
    resolveFamilyOutputId
} from "./midi-logic.js";

const scaleNotes = [60, 62, 64, 65, 67, 69, 71, 72];

assert.equal(resolveDirectionIndex(1, 1), 0);
assert.equal(resolveDirectionIndex(-1, 1), 1);
assert.equal(resolveDirectionIndex(1, -1), 2);
assert.equal(resolveDirectionIndex(-1, -1), 3);

assert.equal(resolveDirectionalNote(scaleNotes, [0, 2, 4, 6], 1, 1), 60);
assert.equal(resolveDirectionalNote(scaleNotes, [0, 2, 4, 6], -1, 1), 64);
assert.equal(resolveDirectionalNote(scaleNotes, [1, 3, 5, 7], 1, -1), 69);
assert.equal(resolveDirectionalNote(scaleNotes, [1, 3, 5, 7], -1, -1), 72);

assert.equal(durationFractionToMs(120, 1, 16), 125);
assert.equal(durationFractionToMs(120, 1, 8), 250);
assert.equal(durationFractionToMs(90, 1, 4), 667);

assert.equal(
    resolveFamilyOutputId("default", { strings: "override" }, "strings", [
        { id: "default", name: "Default" },
        { id: "override", name: "Override" }
    ]),
    "override"
);
assert.equal(
    resolveFamilyOutputId("default", { strings: "missing" }, "strings", [{ id: "default", name: "Default" }]),
    "default"
);
assert.equal(
    resolveFamilyOutputId("missing", { strings: null }, "strings", [{ id: "default", name: "Default" }]),
    null
);

const expiredAndActive = [
    { sequence: 3, endTimeMs: 300 },
    { sequence: 1, endTimeMs: 500 },
    { sequence: 2, endTimeMs: 800 }
];
const active = pruneExpiredVoices(expiredAndActive, 0.45);
assert.deepEqual(active.map((voice) => voice.sequence), [1, 2]);
assert.equal(pickOldestVoice(active, 2).sequence, 1);
assert.equal(pickOldestVoice(active, 3), null);

assert.equal(ccCacheKey("strings", "resonance", "out-1", 2), "strings:resonance:out-1:2");

console.log("test-logic.js: all checks passed");
