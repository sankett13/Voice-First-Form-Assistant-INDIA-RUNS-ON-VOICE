import { describe, expect, it } from "vitest";
import { FORMS } from "@/forms";
import {
  currentField,
  FAILURES_BEFORE_SKIP,
  missingFields,
  reduce,
  startInterview,
  type Candidate,
  type InterviewEvent,
  type InterviewState,
} from "./interview";

const form = FORMS[0];
const candidate: Candidate = { heard: "x", formValue: "फ", userValue: "u", source: "spoken" };

function run(state: InterviewState, ...events: InterviewEvent[]): InterviewState {
  return events.reduce((current, event) => reduce(form, current, event), state);
}

const answerCurrent = (state: InterviewState) =>
  run(state, { type: "understood", candidate }, { type: "confirm" });

describe("interview", () => {
  it("writes an answer only after it is confirmed", () => {
    const heard = run(startInterview(), { type: "understood", candidate });
    expect(heard.phase).toBe("confirming");
    expect(heard.answers).toEqual({});

    const confirmed = run(heard, { type: "confirm" });
    expect(confirmed.index).toBe(1);
    expect(confirmed.answers[form.fields[0].id]).toEqual({
      status: "confirmed",
      formValue: "फ",
      userValue: "u",
      source: "spoken",
    });
  });

  it("counts a rejected answer and asks again without saving it", () => {
    const state = run(startInterview(), { type: "understood", candidate }, { type: "reject" });
    expect(state.phase).toBe("asking");
    expect(state.failures).toBe(1);
    expect(state.answers).toEqual({});
  });

  it("only allows skipping after repeated failures, and marks the field incomplete", () => {
    let state = startInterview();
    expect(run(state, { type: "skip" })).toBe(state);
    for (let i = 0; i < FAILURES_BEFORE_SKIP; i++) state = run(state, { type: "not-understood" });
    state = run(state, { type: "skip" });
    expect(state.index).toBe(1);
    expect(state.answers[form.fields[0].id]).toEqual({ status: "skipped" });
    expect(missingFields(form, state)).toHaveLength(form.fields.length);
  });

  it("reaches review after the last field and can correct one field", () => {
    let state = startInterview();
    for (let i = 0; i < form.fields.length; i++) state = answerCurrent(state);
    expect(state.phase).toBe("review");
    expect(missingFields(form, state)).toHaveLength(0);

    const fieldId = form.fields[2].id;
    state = run(state, { type: "edit", fieldId });
    expect(currentField(form, state).id).toBe(fieldId);
    state = run(state, { type: "understood", candidate: { ...candidate, userValue: "new" } }, { type: "confirm" });
    expect(state.phase).toBe("review");
    expect(state.answers[fieldId]).toMatchObject({ userValue: "new" });
  });

  it("ignores events that do not fit the current phase", () => {
    const state = startInterview();
    expect(run(state, { type: "confirm" })).toBe(state);
    expect(run(state, { type: "reject" })).toBe(state);
    expect(run(state, { type: "edit", fieldId: form.fields[0].id })).toBe(state);
  });
});
