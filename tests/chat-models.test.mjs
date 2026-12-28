import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  CHAT_MODELS,
  DEFAULT_CHAT_MODEL,
  LOCAL_CHAT_MODEL,
  resolveChatModel,
  resolveRequestedChatModel
} from "../src/chat-models.ts";

test("resolves selected chat models and preserves the existing default", () => {
  assert.equal(resolveChatModel(undefined).id, DEFAULT_CHAT_MODEL.id);
  for (const model of CHAT_MODELS) {
    assert.equal(resolveChatModel(model.id).id, model.id);
  }
});

test("local development requires an explicit model and blocks unavailable local AI", () => {
  assert.throws(
    () => resolveRequestedChatModel(undefined, true),
    /Select a model/
  );
  assert.throws(
    () => resolveRequestedChatModel(LOCAL_CHAT_MODEL.id, false),
    /not enabled/
  );
  assert.equal(
    resolveRequestedChatModel(LOCAL_CHAT_MODEL.id, true).id,
    LOCAL_CHAT_MODEL.id
  );
  assert.equal(
    resolveRequestedChatModel(CHAT_MODELS[1].id, true).id,
    CHAT_MODELS[1].id
  );
  assert.equal(
    resolveRequestedChatModel(undefined, false).id,
    DEFAULT_CHAT_MODEL.id
  );
});

test("rejects unrecognized or invalid model requests", () => {
  for (const value of ["@cf/unknown/model", null, 123, {}]) {
    assert.throws(() => resolveChatModel(value), /Unsupported chat model/);
  }
});
