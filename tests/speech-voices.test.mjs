import { strict as assert } from "node:assert";
import { test } from "node:test";
import { googleVoices, preferredVoice } from "../src/speech-voices.ts";

test("prefers Google UK English Female, including when it is online", () => {
  const voices = [
    { name: "Device Enhanced", lang: "en-US", localService: true },
    { name: "Google UK English Female", lang: "en-GB", localService: false }
  ];
  assert.equal(preferredVoice(voices, "en-US"), voices[1]);
});

test("prefers an enhanced device voice in the current locale", () => {
  const voices = [
    { name: "Online Natural", lang: "en-US", localService: false },
    { name: "Device", lang: "en-US", localService: true },
    { name: "Device Enhanced", lang: "en-US", localService: true }
  ];
  assert.equal(preferredVoice(voices, "en-US"), voices[2]);
});

test("lists only Google voices and uses one before a device fallback", () => {
  const voices = [
    { name: "Device Enhanced", lang: "en-US", localService: true },
    { name: "Google US English", lang: "en-US", localService: false },
    { name: "Google français", lang: "fr-FR", localService: false }
  ];
  assert.deepEqual(googleVoices(voices), voices.slice(1));
  assert.equal(preferredVoice(voices, "en-US"), voices[1]);
  assert.deepEqual(googleVoices([voices[0]]), []);
});

test("falls back to the device language if the Google voice is unavailable", () => {
  const voices = [
    { name: "French Premium", lang: "fr-FR", localService: true },
    { name: "English", lang: "en-GB", localService: true },
    { name: "Online", lang: "en-US", localService: false }
  ];
  assert.equal(preferredVoice(voices, "en-US"), voices[1]);
  assert.equal(preferredVoice([voices[2]], "en-US"), undefined);
  assert.equal(preferredVoice([], "en-US"), undefined);
});
