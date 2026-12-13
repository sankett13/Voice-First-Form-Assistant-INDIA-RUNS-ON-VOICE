import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { SessionSnapshot, SpeechItem, Stage, TurnResult } from "@/lib/api/types";

const voice = vi.hoisted(() => ({
  supported: true as boolean | null,
  error: null as string | null,
  speak: vi.fn(async () => {}),
  listen: vi.fn(async () => null as Blob | null),
  converse: vi.fn(async () => null as Blob | null),
  stop: vi.fn(),
  prime: vi.fn(),
  checkSupport: vi.fn(),
  setThinking: vi.fn(),
  setError: vi.fn(),
  expectSpeech: vi.fn(),
  setTranscript: vi.fn(),
  finish: vi.fn(),
}));

vi.mock("./voice.store", () => ({ useVoiceStore: { getState: () => voice } }));

const services = vi.hoisted(() => ({
  sessionService: {
    create: vi.fn(),
    get: vi.fn(),
    remove: vi.fn(async () => {}),
    detectLanguage: vi.fn(),
    confirmLanguage: vi.fn(),
    setLanguage: vi.fn(),
    chooseFormLanguage: vi.fn(),
    selectForm: vi.fn(),
    answer: vi.fn(),
    confirm: vi.fn(),
    skip: vi.fn(),
    goto: vi.fn(),
    rewind: vi.fn(),
  },
  healthService: { check: vi.fn() },
}));

vi.mock("@/lib/api/services/session.service", () => ({ sessionService: services.sessionService }));
vi.mock("@/lib/api/services/health.service", () => ({ healthService: services.healthService }));

import { routeForStage, useSessionStore } from "./session.store";

const snapshot = (partial: Partial<SessionSnapshot> = {}): SessionSnapshot => ({
  id: "s1",
  stage: "language_detect",
  lang: null,
  candidateLang: null,
  heard: "",
  manualLanguage: false,
  formLang: null,
  formId: null,
  progress: { answered: 0, total: 0, index: 0 },
  current: null,
  pending: null,
  answers: {},
  skipped: [],
  capabilities: { stt: true, tts: true, llm: true },
  ...partial,
});

interface TurnParts {
  snapshot?: Partial<SessionSnapshot>;
  transcript?: string | null;
  speech?: SpeechItem[];
  listen?: boolean;
  notice?: TurnResult["notice"];
}

const turn = (partial: TurnParts = {}): TurnResult => ({
  snapshot: snapshot(partial.snapshot),
  transcript: partial.transcript ?? null,
  speech: partial.speech ?? [],
  listen: partial.listen ?? false,
  notice: partial.notice ?? null,
});

const say = (text: string): SpeechItem => ({ text, lang: "en", audio: { url: "/audio/x.mp3", mimeType: "audio/mpeg" } });

const reset = () =>
  useSessionStore.setState({ ready: false, offline: false, session: null, entryStarted: false, busy: false, message: null, paused: false, capabilities: { stt: false, tts: false, llm: false } });

beforeEach(() => {
  vi.clearAllMocks();
  voice.supported = true;
  voice.error = null;
  voice.listen.mockResolvedValue(null);
  voice.converse.mockResolvedValue(null);
  reset();
});

// sessionStorage does not exist in the node test environment; the store must cope without it.
describe("routeForStage", () => {
  it.each<[Stage, string | null, string]>([
    ["language_detect", null, "/language"],
    ["language_confirm", null, "/language"],
    ["form_language", null, "/form-language"],
    ["form_select", null, "/forms"],
    ["asking", "scholarship", "/fill/scholarship"],
    ["confirming", "scholarship", "/fill/scholarship"],
    ["review", "scholarship", "/fill/scholarship"],
    ["asking", null, "/forms"],
  ])("%s -> page", (stage, formId, path) => {
    expect(routeForStage(stage, formId)).toBe(path);
  });
});

describe("start", () => {
  it("creates a session, asks for the language while already listening", async () => {
    services.sessionService.create.mockResolvedValue(snapshot());
    services.sessionService.rewind.mockResolvedValue(turn({ speech: [say("Say your language.")], listen: true }));
    await useSessionStore.getState().start();

    const state = useSessionStore.getState();
    expect(state.entryStarted).toBe(true);
    expect(state.session?.id).toBe("s1");
    expect(voice.prime).toHaveBeenCalled();
    expect(voice.converse).toHaveBeenCalledWith([expect.objectContaining({ text: "Say your language." })], undefined);
  });

  it("does not open the microphone when the server has no speech service", async () => {
    services.sessionService.create.mockResolvedValue(snapshot({ capabilities: { stt: false, tts: false, llm: false } }));
    services.sessionService.rewind.mockResolvedValue(turn({ snapshot: { capabilities: { stt: false, tts: false, llm: false } }, listen: true }));
    await useSessionStore.getState().start();
    expect(voice.listen).not.toHaveBeenCalled();
    expect(voice.converse).not.toHaveBeenCalled();
    expect(useSessionStore.getState().entryStarted).toBe(true);
  });

  it("reports an unreachable server instead of throwing", async () => {
    services.sessionService.create.mockRejectedValue(new ApiError("network", "down", 0));
    await useSessionStore.getState().start();
    expect(useSessionStore.getState().offline).toBe(true);
    expect(useSessionStore.getState().message).toBeTruthy();
  });
});

describe("turns", () => {
  beforeEach(() => {
    useSessionStore.setState({ session: snapshot({ stage: "language_confirm", lang: null, candidateLang: "hi" }) });
  });

  it("applies the new snapshot and plays what the assistant said", async () => {
    services.sessionService.setLanguage.mockResolvedValue(turn({ snapshot: { stage: "form_language", lang: "gu" }, speech: [say("Which language?")] }));
    await useSessionStore.getState().setLanguage("gu");

    expect(useSessionStore.getState().session).toMatchObject({ stage: "form_language", lang: "gu" });
    expect(voice.speak).toHaveBeenCalledWith([expect.objectContaining({ text: "Which language?" })]);
    expect(useSessionStore.getState().busy).toBe(false);
  });

  it("listens while speaking when the server asks, and sends the recording to the current step", async () => {
    const recording = new Blob(["x"]);
    voice.converse.mockResolvedValueOnce(recording);
    services.sessionService.setLanguage.mockResolvedValue(turn({ snapshot: { stage: "form_language", lang: "hi" }, listen: true, speech: [say("Which?")] }));
    services.sessionService.chooseFormLanguage.mockResolvedValue(turn({ snapshot: { stage: "form_select", lang: "hi", formLang: "en" } }));

    await useSessionStore.getState().setLanguage("hi");

    expect(services.sessionService.chooseFormLanguage).toHaveBeenCalledWith("s1", { audio: recording }, expect.any(AbortSignal));
    expect(useSessionStore.getState().session?.stage).toBe("form_select");
  });

  it("does not open the microphone when the server does not ask to", async () => {
    services.sessionService.skip.mockResolvedValue(turn({ snapshot: { stage: "review", lang: "en" }, listen: false }));
    await useSessionStore.getState().skip();
    expect(voice.listen).not.toHaveBeenCalled();
    expect(voice.converse).not.toHaveBeenCalled();
  });

  it("shows a spoken-language message for an empty recording", async () => {
    services.sessionService.setLanguage.mockResolvedValue(turn({ snapshot: { stage: "language_detect", lang: "hi" }, notice: "no_speech" }));
    await useSessionStore.getState().setLanguage("hi");
    expect(useSessionStore.getState().message).toContain("आवाज़");
  });

  it("shows the assistant's own words when an answer was not understood", async () => {
    services.sessionService.answer.mockResolvedValue(
      turn({ snapshot: { stage: "asking", lang: "en" }, notice: "not_understood", speech: [say("Sorry, I did not understand.")] }),
    );
    await useSessionStore.getState().answerText("blah");
    expect(useSessionStore.getState().message).toBe("Sorry, I did not understand.");
  });

  it("ignores a slow reply that a newer action has replaced", async () => {
    let finishSlow!: (result: TurnResult) => void;
    services.sessionService.setLanguage.mockReturnValueOnce(new Promise<TurnResult>((resolve) => (finishSlow = resolve)));
    services.sessionService.skip.mockResolvedValue(turn({ snapshot: { stage: "review", lang: "en" } }));

    const slow = useSessionStore.getState().setLanguage("hi");
    await useSessionStore.getState().skip();
    finishSlow(turn({ snapshot: { stage: "form_language", lang: "hi" } }));
    await slow;

    expect(useSessionStore.getState().session?.stage).toBe("review");
  });

  it("starts over when the server says the session has expired", async () => {
    services.sessionService.skip.mockRejectedValue(new ApiError("session_not_found", "gone", 404));
    useSessionStore.setState({ entryStarted: true });
    await useSessionStore.getState().skip();

    const state = useSessionStore.getState();
    expect(state.session).toBeNull();
    expect(state.entryStarted).toBe(false);
    expect(state.message).toContain("expired");
  });

  it("explains a network failure in the applicant's language", async () => {
    useSessionStore.setState({ session: snapshot({ stage: "asking", lang: "gu", formId: "f" }) });
    services.sessionService.answer.mockRejectedValue(new ApiError("network", "x", 0));
    await useSessionStore.getState().answerText("hi");
    expect(useSessionStore.getState().message).toContain("અવાજ ઓળખ");
  });

  it("goes back to the language page, not the home screen, when the first step is revisited", async () => {
    useSessionStore.setState({ session: snapshot({ stage: "form_language", lang: "hi" }), entryStarted: true });
    services.sessionService.rewind.mockResolvedValue(turn({ snapshot: { stage: "language_detect", lang: null } }));
    await useSessionStore.getState().rewind("language");
    expect(useSessionStore.getState().entryStarted).toBe(true);
    expect(useSessionStore.getState().session?.stage).toBe("language_detect");
    expect(routeForStage("language_detect", null)).toBe("/language");
    expect(services.sessionService.rewind).toHaveBeenCalledWith("s1", "language");
  });
});

describe("pause and resume", () => {
  const capable = { stt: true, tts: true, llm: true };
  const asking = { stage: "asking" as const, lang: "en" as const, formId: "f", capabilities: capable };

  beforeEach(() => useSessionStore.setState({ session: snapshot(asking) }));

  it("shuts the microphone, then says the last prompt again and listens", async () => {
    services.sessionService.goto.mockResolvedValue(turn({ snapshot: asking, speech: [say("Your name?")], listen: true }));
    await useSessionStore.getState().goto({ fieldId: "name" });

    useSessionStore.getState().pause();
    expect(voice.stop).toHaveBeenCalled();
    expect(useSessionStore.getState().paused).toBe(true);

    voice.converse.mockClear();
    await useSessionStore.getState().resume();
    expect(useSessionStore.getState().paused).toBe(false);
    expect(voice.converse).toHaveBeenCalledWith([expect.objectContaining({ text: "Your name?" })], undefined);
  });

  it("keeps a reply that arrives while paused, without speaking it", async () => {
    let finish!: (result: TurnResult) => void;
    services.sessionService.answer.mockReturnValueOnce(new Promise<TurnResult>((resolve) => (finish = resolve)));
    const sending = useSessionStore.getState().answerText("Asha");
    useSessionStore.getState().pause();
    finish(turn({ snapshot: { ...asking, stage: "confirming" }, speech: [say("Asha. Correct?")], listen: true }));
    await sending;

    expect(useSessionStore.getState().session?.stage).toBe("confirming");
    expect(voice.converse).not.toHaveBeenCalled();
    expect(voice.speak).not.toHaveBeenCalled();
  });
});

describe("init and reset", () => {
  it("restores a saved session and learns what the server can do", async () => {
    const store = new Map<string, string>([["formsaathi.session", "s9"]]);
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    services.healthService.check.mockResolvedValue({ status: "ok", capabilities: { stt: true, tts: true, llm: false }, forms: 3 });
    services.sessionService.get.mockResolvedValue(snapshot({ id: "s9", stage: "forms" as Stage }));

    await useSessionStore.getState().init();

    const state = useSessionStore.getState();
    expect(state.ready).toBe(true);
    expect(state.session?.id).toBe("s9");
    expect(state.capabilities.stt).toBe(true);
    vi.unstubAllGlobals();
  });

  it("forgets a saved session the server no longer has", async () => {
    const store = new Map<string, string>([["formsaathi.session", "gone"]]);
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    services.healthService.check.mockResolvedValue({ status: "ok", capabilities: { stt: false, tts: false, llm: false }, forms: 3 });
    services.sessionService.get.mockRejectedValue(new ApiError("session_not_found", "gone", 404));

    await useSessionStore.getState().init();

    expect(useSessionStore.getState().session).toBeNull();
    expect(store.has("formsaathi.session")).toBe(false);
    vi.unstubAllGlobals();
  });

  it("marks the server offline when it cannot be reached", async () => {
    services.healthService.check.mockRejectedValue(new ApiError("network", "x", 0));
    await useSessionStore.getState().init();
    expect(useSessionStore.getState()).toMatchObject({ offline: true, ready: true });
  });

  it("deletes the session on the server when the applicant starts over", async () => {
    useSessionStore.setState({ session: snapshot({ id: "s5" }), entryStarted: true });
    await useSessionStore.getState().reset();
    expect(services.sessionService.remove).toHaveBeenCalledWith("s5");
    expect(useSessionStore.getState().session).toBeNull();
    expect(useSessionStore.getState().entryStarted).toBe(false);
    expect(voice.stop).toHaveBeenCalled();
  });
});
