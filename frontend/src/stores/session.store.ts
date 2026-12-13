/**
 * The applicant's conversation with the backend.
 *
 * The server owns the state machine; this store holds the latest snapshot and turns user
 * actions (a tap, a recording, typed text) into API calls. After every call it plays what the
 * assistant said and, if the server asks for it, opens the microphone for the reply.
 */
import { create } from "zustand";
import type { Lang } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { toApiError } from "@/lib/api/client";
import type { ApiError } from "@/lib/api/errors";
import { healthService } from "@/lib/api/services/health.service";
import { sessionService, type Input } from "@/lib/api/services/session.service";
import type { Capabilities, RewindStep, SessionSnapshot, SpeechItem, Stage, TurnResult } from "@/lib/api/types";
import { useVoiceStore, type VoiceError } from "./voice.store";

const STORAGE_KEY = "formsaathi.session";
/** People pause inside an Aadhaar number or an address, so these wait longer before the answer ends. */
const PAUSING_FIELDS = ["aadhaar", "address"];
const LONG_SILENCE_MS = 2600;

export const NO_CAPABILITIES: Capabilities = { stt: false, tts: false, llm: false };

/** The page that shows a stage. The server decides the stage; the pages follow it. */
export function routeForStage(stage: Stage, formId: string | null): string {
  switch (stage) {
    case "language_detect":
    case "language_confirm":
      return "/language";
    case "form_language":
      return "/form-language";
    case "form_select":
      return "/forms";
    default:
      return formId ? `/fill/${formId}` : "/forms";
  }
}

interface SessionState {
  /** The first look at the server (and any saved session) has finished. */
  ready: boolean;
  /** The server is unreachable. */
  offline: boolean;
  capabilities: Capabilities;
  session: SessionSnapshot | null;
  /** The visitor pressed the big mic on the home screen. */
  entryStarted: boolean;
  /** A request is in flight. */
  busy: boolean;
  /** Something to tell the applicant, in their language: not understood, no speech, an error. */
  message: string | null;
  /** The answer to a question the applicant asked about the form. */
  reply: string | null;

  /** The applicant paused the conversation: nothing is spoken and the microphone stays shut. */
  paused: boolean;

  init(): Promise<void>;
  pause(): void;
  /** Says the last prompt again and listens for the reply. */
  resume(): Promise<void>;
  /** The home mic: starts a session, asks for the language, then listens. */
  start(): Promise<void>;
  /** The mic button on any step: listen for a spoken reply to whatever is being asked. */
  listen(): Promise<void>;

  setLanguage(lang: Lang): Promise<void>;
  confirmLanguage(decision: "yes" | "no"): Promise<void>;
  chooseFormLanguage(lang: Lang): Promise<void>;
  selectForm(formId: string): Promise<void>;
  answerText(text: string): Promise<void>;
  confirmAnswer(decision: "yes" | "no"): Promise<void>;
  skip(): Promise<void>;
  readCard(photos: Blob[]): Promise<void>;
  goto(target: { fieldId: string } | { previous: true }): Promise<void>;
  rewind(step: RewindStep): Promise<void>;
  /** Delete the session and its answers, and go back to the start. */
  reset(): Promise<void>;
  clearMessage(): void;
}

/** Bumped on every new action, so a slow reply from an old one is ignored. */
let token = 0;
let abort: AbortController | null = null;
/** What the assistant last said, and whether it wanted a reply, so resuming can repeat it. */
let lastPrompt: Pick<TurnResult, "speech" | "listen"> = { speech: [], listen: false };

function remember(id: string | null) {
  try {
    if (id) sessionStorage.setItem(STORAGE_KEY, id);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked; the session just will not survive a refresh.
  }
}

function recall(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export const useSessionStore = create<SessionState>()((set, get) => {
  const voice = () => useVoiceStore.getState();
  const langOf = (): Lang => get().session?.lang ?? "en";

  /** Text for the applicant, in their language where we have it. */
  function describeError(error: ApiError): string {
    const ui = STRINGS[langOf()];
    if (error.isNetwork) return ui.micErrors.network;
    if (error.code === "llm_unavailable") return ui.llmError;
    if (error.code.startsWith("stt_") || error.code.startsWith("tts_")) return ui.micErrors.network;
    return error.message;
  }

  function messageFor(result: TurnResult): string | null {
    const ui = STRINGS[result.snapshot.lang ?? "en"];
    switch (result.notice) {
      case "no_speech":
        return ui.micErrors["no-speech"];
      case "not_understood":
      case "unclear_yes_no":
      case "correct_it":
      case "more_digits":
      case "card_unreadable":
        return result.speech[0]?.text ?? null;
      case "language_unknown":
        return "We could not tell the language. Say it, for example “Hindi”, or tap it below.";
      default:
        return null;
    }
  }

  /** Plays the reply and, if asked, listens at the same time and sends what is said. */
  async function afterTurn(result: TurnResult, mine: number) {
    set({ session: result.snapshot, message: messageFor(result), reply: result.notice === "answered" ? (result.speech[0]?.text ?? null) : null, busy: false });
    remember(result.snapshot.id);
    voice().setTranscript(result.transcript ?? "");
    voice().setThinking(false);

    lastPrompt = { speech: result.speech, listen: result.listen };
    // Paused while the reply was on its way: show it, but wait to be resumed.
    if (get().paused) return;
    await deliver(mine);
  }

  /** Says the last prompt, listening at the same time if it wants a reply. */
  async function deliver(mine: number) {
    const { speech, listen } = lastPrompt;
    const willListen = listen && !!get().session?.capabilities.stt && !!voice().supported;
    if (!willListen) return voice().speak(speech);
    await listenAndSubmit(mine, speech);
  }

  /** Runs one API call as the newest action, and applies its result. */
  async function run(call: (id: string, signal: AbortSignal) => Promise<TurnResult>) {
    const id = get().session?.id;
    if (!id) return;
    abort?.abort();
    voice().stop();
    const mine = ++token;
    abort = new AbortController();
    set({ busy: true, message: null, reply: null, paused: false });
    voice().setThinking(true);
    try {
      const result = await call(id, abort.signal);
      if (mine !== token) return;
      await afterTurn(result, mine);
    } catch (error) {
      if (mine !== token) return;
      handleFailure(toApiError(error));
    }
  }

  function handleFailure(error: ApiError) {
    if (error.code === "canceled") return;
    voice().stop();
    if (error.isSessionGone) {
      remember(null);
      set({ session: null, entryStarted: false, busy: false, message: "Your session expired, so we started again." });
      return;
    }
    set({ busy: false, message: describeError(error), offline: error.isNetwork });
  }

  /**
   * Records the next reply and sends it to whichever step the server is waiting on. With
   * items, they are spoken meanwhile and the applicant may answer over them.
   */
  async function listenAndSubmit(mine: number, items?: SpeechItem[]) {
    const pauses = get().session?.current?.fieldIds.some((id) => PAUSING_FIELDS.includes(id));
    const options = pauses ? { silenceMs: LONG_SILENCE_MS } : undefined;
    const blob = await (items ? voice().converse(items, options) : voice().listen(options));
    if (mine !== token) return;
    if (!blob) {
      const error = voice().error as VoiceError | null;
      if (error === "no-speech") set({ message: STRINGS[langOf()].micErrors["no-speech"] });
      return;
    }
    await submitRecording(blob);
  }

  async function submitRecording(blob: Blob) {
    const stage = get().session?.stage;
    const input: Input = { audio: blob };
    switch (stage) {
      case "language_detect":
        return run((id, signal) => sessionService.detectLanguage(id, input, signal));
      case "language_confirm":
        return run((id, signal) => sessionService.confirmLanguage(id, input, signal));
      case "form_language":
        return run((id, signal) => sessionService.chooseFormLanguage(id, input, signal));
      case "form_select":
        return run((id, signal) => sessionService.selectForm(id, input, signal));
      case "asking":
        return run((id, signal) => sessionService.answer(id, input, signal));
      case "confirming":
        return run((id, signal) => sessionService.confirm(id, input, signal));
      default:
        voice().stop();
    }
  }

  return {
    ready: false,
    offline: false,
    capabilities: NO_CAPABILITIES,
    session: null,
    entryStarted: false,
    busy: false,
    message: null,
    reply: null,
    paused: false,

    pause: () => {
      set({ paused: true, message: null });
      // A request in flight is left to finish, so what was already said is not lost.
      if (get().busy) return;
      token += 1;
      voice().stop();
      voice().setError(null);
    },

    resume: async () => {
      voice().prime();
      set({ paused: false, message: null });
      if (get().busy) return;
      await deliver(++token);
    },

    init: async () => {
      voice().checkSupport();
      const saved = recall();
      const [health, snapshot] = await Promise.allSettled([
        healthService.check(),
        saved ? sessionService.get(saved) : Promise.resolve(null),
      ]);
      if (health.status === "fulfilled") set({ capabilities: health.value.capabilities, offline: false });
      else set({ offline: true });
      if (snapshot.status === "fulfilled" && snapshot.value) set({ session: snapshot.value });
      else remember(null);
      set({ ready: true });
    },

    start: async () => {
      voice().prime();
      set({ entryStarted: true, message: null });
      let session = get().session;
      if (!session) {
        try {
          session = await sessionService.create();
        } catch (error) {
          return handleFailure(toApiError(error));
        }
        remember(session.id);
        set({ session });
      }
      const mine = ++token;
      abort?.abort();
      if (session.stage !== "language_detect") return;
      // Entering the language step makes the server ask for the language; the mic opens after that.
      voice().expectSpeech();
      try {
        const result = await sessionService.rewind(session.id, "language");
        if (mine === token) await afterTurn(result, mine);
      } catch (error) {
        if (mine === token) handleFailure(toApiError(error));
      }
    },

    listen: async () => {
      voice().prime();
      const mine = ++token;
      abort?.abort();
      set({ message: null, paused: false });
      await listenAndSubmit(mine);
    },

    setLanguage: (lang) => run((id) => sessionService.setLanguage(id, lang)),
    confirmLanguage: (decision) => run((id) => sessionService.confirmLanguage(id, { decision })),
    chooseFormLanguage: (lang) => run((id) => sessionService.chooseFormLanguage(id, { lang })),
    selectForm: (formId) => run((id) => sessionService.selectForm(id, { formId })),
    answerText: (text) => run((id, signal) => sessionService.answer(id, { text }, signal)),
    confirmAnswer: (decision) => run((id) => sessionService.confirm(id, { decision })),
    readCard: (photos) => run((id, signal) => sessionService.readCard(id, photos, signal)),
    skip: () => run((id) => sessionService.skip(id)),
    goto: (target) => run((id) => sessionService.goto(id, target)),
    rewind: async (step) => {
      await run((id) => sessionService.rewind(id, step));
    },

    reset: async () => {
      abort?.abort();
      token += 1;
      voice().stop();
      const id = get().session?.id;
      remember(null);
      lastPrompt = { speech: [], listen: false };
      set({ session: null, entryStarted: false, busy: false, message: null, reply: null, paused: false });
      if (id) await sessionService.remove(id).catch(() => {});
    },

    clearMessage: () => set({ message: null }),
  };
});
