"use client";

/**
 * The optional shortcut: a photo of a document the form takes fills what is printed on it.
 * The applicant is told where the photo goes before choosing one.
 */
import { useRef, useState } from "react";
import type { FILL_STRINGS } from "@/i18n/fill-strings";
import type { Lang } from "@/i18n/languages";
import type { DocumentType } from "@/lib/api/types";

/** Long side of the photo that is uploaded: enough to read a card, small enough to send quickly. */
const MAX_SIDE = 1600;

async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not prepare the photo."))), "image/jpeg", 0.85));
}

interface Props {
  lang: Lang;
  ui: (typeof FILL_STRINGS)[Lang]["card"];
  /** What the chosen form takes, the recommended one first. */
  documents: DocumentType[];
  disabled: boolean;
  onPhotos(photos: Blob[]): void;
}

export function CardUpload({ lang, ui, documents, disabled, onPhotos }: Props) {
  const names = documents.map((type) => ui.names[type]).join(" / ");
  const dialog = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [failed, setFailed] = useState<string | null>(null);

  async function send() {
    try {
      const photos = await Promise.all(files.slice(0, 2).map(shrink));
      dialog.current?.close();
      onPhotos(photos);
    } catch {
      setFailed("JPG / PNG");
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setFiles([]);
          setFailed(null);
          dialog.current?.showModal();
        }}
        className="inline-flex h-9 items-center rounded-full bg-indigo px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-deep disabled:opacity-50"
      >
        <span lang={lang} className="hidden sm:inline">{ui.button(names)}</span>
        <span lang={lang} className="sm:hidden">{names}</span>
      </button>

      <dialog ref={dialog} lang={lang} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-hairline bg-white p-6 text-night backdrop:bg-night/40">
        <h2 className="font-display text-2xl leading-snug">{ui.title}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {documents.map((type, index) => (
            <li key={type} className={`rounded-full px-3 py-1 text-sm ${index === 0 ? "bg-indigo-soft font-semibold text-indigo-deep" : "border border-hairline text-muted"}`}>
              {ui.names[type]}
              {index === 0 && ` · ${ui.recommended}`}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">{ui.consent}</p>
        <label className="mt-4 block text-sm font-semibold">
          {ui.choose}
          {/* Keyed by the file count so a reopened dialog starts empty. */}
          <input
            key={files.length === 0 ? "empty" : "chosen"}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
            className="mt-2 block w-full text-sm font-normal file:mr-3 file:rounded-xl file:border-0 file:bg-indigo-soft file:px-3 file:py-2 file:text-indigo-deep"
          />
        </label>
        {failed && <p role="alert" className="mt-2 text-sm text-brick-deep">{failed}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className="h-11 rounded-xl border border-hairline font-semibold hover:border-night/40">
            {ui.cancel}
          </button>
          <button type="button" disabled={!files.length} onClick={() => void send()} className="h-11 rounded-xl bg-night font-semibold text-white disabled:opacity-40">
            {ui.read}
          </button>
        </div>
      </dialog>
    </>
  );
}
