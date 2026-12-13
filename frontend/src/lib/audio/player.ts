/** Plays the assistant's speech, one clip after another. */
import { API_ORIGIN } from "../api/client";
import type { SpeechItem } from "../api/types";

/** A one-sample silent clip, played from a tap to unlock audio on iOS and Safari. */
const SILENT_WAV = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACA";

let player: HTMLAudioElement | null = null;
let playId = 0;
/** Told which item is being heard, and null once nothing is. */
let report: ((item: SpeechItem | null) => void) | undefined;

function getPlayer(): HTMLAudioElement {
  player ??= new Audio();
  return player;
}

/** Call from a tap or click, so the browser allows playback later. */
export function primePlayback(): void {
  const audio = getPlayer();
  audio.src = SILENT_WAV;
  void audio.play().catch(() => {});
}

export function stopPlayback(): void {
  playId += 1;
  if (player) {
    player.onplaying = player.onended = player.onerror = null;
    player.pause();
  }
  report?.(null);
  report = undefined;
}

export function sourceOf(item: SpeechItem): string | null {
  const audio = item.audio;
  if (!audio) return null;
  if (audio.url) return `${API_ORIGIN}${audio.url}`;
  if (audio.base64) return `data:${audio.mimeType};base64,${audio.base64}`;
  return null;
}

/**
 * Plays the items in order, then resolves. An item with no audio, a missing file or blocked
 * autoplay never stops the flow: that item is skipped and its text stays on screen.
 */
export function playSpeech(items: SpeechItem[], onItem?: (item: SpeechItem | null) => void): Promise<void> {
  stopPlayback();
  report = onItem;
  const mine = playId;
  const audio = getPlayer();

  return new Promise((resolve) => {
    const next = (index: number) => {
      if (mine !== playId) return resolve();
      const source = items[index] ? sourceOf(items[index]) : null;
      if (index >= items.length) {
        audio.onplaying = null;
        report?.(null);
        return resolve();
      }
      if (!source) return next(index + 1);

      // A missing file fires both onerror and a rejected play(); only advance once.
      let advanced = false;
      const skip = () => {
        if (advanced) return;
        advanced = true;
        next(index + 1);
      };
      audio.onplaying = () => report?.(items[index]);
      audio.onended = skip;
      audio.onerror = skip;
      audio.src = source;
      audio.play().catch(skip);
    };
    next(0);
  });
}
