"""
Generates the recorded prompts and questions with Edge TTS (free, no key).

    pip install edge-tts
    python scripts/generate-audio.py          # only missing files
    python scripts/generate-audio.py --force  # regenerate everything

The text comes from src/i18n/prompts.json and src/forms/*.json, the same files the app
shows on screen, so audio and text cannot drift apart. Output: public/audio/<lang>/<key>.mp3,
where <key> is a prompt name or "<formId>.<fieldId>". Commit the generated files.
"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
VOICES = {"hi": "hi-IN-SwaraNeural", "en": "en-IN-NeerjaNeural", "gu": "gu-IN-DhwaniNeural"}


def collect():
    """Yields (lang, key, text) for everything that is spoken."""
    prompts = json.loads((ROOT / "src/i18n/prompts.json").read_text(encoding="utf-8"))
    for key, texts in prompts.items():
        for lang, text in texts.items():
            yield lang, key, text
    for path in sorted((ROOT / "src/forms").glob("*.json")):
        form = json.loads(path.read_text(encoding="utf-8"))
        for field in form["fields"]:
            for lang, text in field["question"].items():
                yield lang, f'{form["formId"]}.{field["id"]}', text


async def main():
    force = "--force" in sys.argv
    jobs = []
    for lang, key, text in collect():
        target = ROOT / "public/audio" / lang / f"{key}.mp3"
        if target.exists() and not force:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        jobs.append((target, text, VOICES[lang]))

    failed = []
    for target, text, voice in jobs:
        try:
            await edge_tts.Communicate(text, voice).save(str(target))
            print("ok  ", target.relative_to(ROOT))
        except Exception as error:  # noqa: BLE001 - report and carry on
            failed.append(target)
            print("FAIL", target.relative_to(ROOT), error)
    print(f"{len(jobs) - len(failed)} generated, {len(failed)} failed, rest already present")
    sys.exit(1 if failed else 0)


asyncio.run(main())
