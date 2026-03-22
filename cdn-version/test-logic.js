import {
    durationFractionToMs,
    pickOldestActiveVoice,
    resolveDirectionSlot,
    resolveFamilyOutputId,
    shouldSendCC
} from "./logic.js";

function assert(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

assert(resolveDirectionSlot(1, 1) === 0, "DR slot failed");
assert(resolveDirectionSlot(-1, 1) === 1, "DL slot failed");
assert(resolveDirectionSlot(1, -1) === 2, "UR slot failed");
assert(resolveDirectionSlot(-1, -1) === 3, "UL slot failed");

assert(Math.round(durationFractionToMs(1, 16, 120)) === 125, "Duration conversion failed");
assert(resolveFamilyOutputId("default", null) === "default", "Route fallback failed");
assert(resolveFamilyOutputId("default", "override") === "override", "Override route failed");

const oldest = pickOldestActiveVoice([
    { id: "b", startedAt: 20 },
    { id: "a", startedAt: 10 },
    { id: "c", startedAt: 30 }
]);
assert(oldest.id === "a", "Oldest voice selection failed");

const cache = new Map();
assert(shouldSendCC(cache, "x", 55) === true, "CC should send first time");
cache.set("x", 55);
assert(shouldSendCC(cache, "x", 55) === false, "CC diffing failed");

console.log("test-logic: all checks passed");
