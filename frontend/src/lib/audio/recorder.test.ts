import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startRecording } from "./recorder";

/** How loud the pretend microphone is right now. */
let level = 0;
/** Clips started so far. Each holds its own number, so a test can tell which one was sent. */
let clips = 0;

class FakeRecorder {
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  private readonly clip = ++clips;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([`clip${this.clip}`]) });
    this.onstop?.();
  }
}

class FakeAudioContext {
  state = "running";
  resume = async () => {};
  createMediaStreamSource = () => ({ connect: () => {}, disconnect: () => {} });
  createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData: (samples: Float32Array) => samples.fill(level) });
}

beforeEach(() => {
  level = 0;
  clips = 0;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  vi.stubGlobal("window", { AudioContext: FakeAudioContext });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const sent = async (recording: ReturnType<typeof startRecording>) => {
  const result = await recording.done;
  return result.ok ? await result.blob.text() : result.error;
};

describe("answering while the question plays", () => {
  it("notices the applicant talking, and sends only the clip that holds the answer", async () => {
    const onSpeech = vi.fn();
    const recording = startRecording({ bargeIn: true, onSpeech });
    await pass(7000); // a long question, nobody talking yet
    expect(onSpeech).not.toHaveBeenCalled();
    const current = clips;
    expect(current).toBeGreaterThan(1); // older audio was dropped

    level = 0.2;
    await pass(500);
    expect(onSpeech).toHaveBeenCalledTimes(1);
    level = 0;
    await pass(1600);
    expect(await sent(recording)).toBe(`clip${current}`);
  });

  it("ignores faint sound, such as the question leaking from the speaker", async () => {
    const onSpeech = vi.fn();
    const recording = startRecording({ bargeIn: true, onSpeech });
    await pass(500);
    level = 0.03; // loud enough for a normal answer, not to interrupt
    await pass(3000);
    expect(onSpeech).not.toHaveBeenCalled();
    recording.cancel();
  });

  it("counts silence only after the question ends, and leaves the question out of the clip", async () => {
    const recording = startRecording({ bargeIn: true });
    await pass(12000);
    recording.promptEnded();
    const afterQuestion = clips;
    await pass(500);
    level = 0.1;
    await pass(500);
    level = 0;
    await pass(1600);
    expect(await sent(recording)).toBe(`clip${afterQuestion}`);
  });

  it("gives up if nothing is said after the question", async () => {
    const recording = startRecording({ bargeIn: true });
    await pass(12000);
    recording.promptEnded();
    await pass(9500);
    expect(await sent(recording)).toBe("no-speech");
  });
});
