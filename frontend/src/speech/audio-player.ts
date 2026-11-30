/** Plays the recorded prompts under public/audio, one clip after another. */
import type { Lang } from "@/i18n/languages";

/** A one-sample silent clip, played from a tap to unlock audio on iOS and Safari. */
const SILENT_WAV = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACA";

export interface Clip {
  lang: Lang;
  /** A prompt name such as "askName", or "<formId>.<fieldId>" for a question. */
  key: string;
}

export const clipUrl = ({ lang, key }: Clip) => `/audio/${lang}/${key}.mp3`;

let player: HTMLAudioElement | null = null;
let playId = 0;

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
    player.onended = player.onerror = null;
    player.pause();
  }
}

/**
 * Plays the clips in order, then calls onEnd. A missing file or a blocked autoplay never
 * stops the flow: that clip is skipped and the text stays on screen.
 */
export function playClips(clips: Clip[], onEnd: () => void): void {
  stopPlayback();
  const mine = playId;
  const audio = getPlayer();

  const next = (index: number) => {
    if (mine !== playId) return;
    if (index >= clips.length) return onEnd();
    // A missing file fires both onerror and a rejected play(); only advance once.
    let advanced = false;
    const skip = () => {
      if (advanced) return;
      advanced = true;
      next(index + 1);
    };
    audio.onended = skip;
    audio.onerror = skip;
    audio.src = clipUrl(clips[index]);
    audio.play().catch(skip);
  };
  next(0);
}
