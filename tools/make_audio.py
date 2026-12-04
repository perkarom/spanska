#!/usr/bin/env python3
"""Skapar ljudklippen i audio/ utifrån ordlistan och fraserna i appen.

  python3 -m venv .venv && .venv/bin/pip install edge-tts   (första gången)
  .venv/bin/python tools/make_audio.py                      skapar det som saknas
  .venv/bin/python tools/make_audio.py --force es_gato nyhet_2   gör om vissa klipp

Görs ett publicerat klipp om: höj AUDIO_CACHE i både app.js och sw.js.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "audio"
# Svenska: samma röst och fart som i Julias + och −
VOICES = {"es-ES": ("es-ES-ElviraNeural", "-10%"), "sv-SE": ("sv-SE-SofieNeural", "-8%")}
TRIES = 6  # edge-tts misslyckas ibland
MIN_BYTES = 2000


def clips():
    out = subprocess.run(
        ["node", "-e", 'console.log(JSON.stringify(require("./app.js").allClips()))'],
        cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


async def make(clip, sem):
    path = AUDIO / f"{clip['name']}.mp3"
    tmp = path.with_suffix(".tmp")
    voice, rate = VOICES[clip["lang"]]
    async with sem:
        for attempt in range(TRIES):
            try:
                await edge_tts.Communicate(clip["text"], voice, rate=rate).save(str(tmp))
                if tmp.stat().st_size < MIN_BYTES:
                    raise RuntimeError("för litet klipp")
                tmp.replace(path)
                print("✓", clip["name"], "–", clip["text"])
                return True
            except Exception as e:  # nätfel m.m.: vänta och försök igen
                err = e
                await asyncio.sleep(1.5 * (attempt + 1))
        tmp.unlink(missing_ok=True)
        print("✗", clip["name"], "–", err)
        return False


async def main():
    force = set(sys.argv[2:]) if sys.argv[1:2] == ["--force"] else set()
    every = clips()
    unknown = force - {c["name"] for c in every}
    if unknown:
        sys.exit("Okända klipp: " + ", ".join(sorted(unknown)))
    AUDIO.mkdir(exist_ok=True)
    todo = [c for c in every if c["name"] in force or not (AUDIO / f"{c['name']}.mp3").exists()]
    sem = asyncio.Semaphore(4)
    ok = await asyncio.gather(*(make(c, sem) for c in todo))
    names = {c["name"] for c in every}
    extra = sorted(p.stem for p in AUDIO.glob("*.mp3") if p.stem not in names)
    print(f"{sum(ok)} skapade, {len(ok) - sum(ok)} misslyckade, {len(every)} klipp totalt")
    if extra:
        print("Används inte längre:", ", ".join(extra))
    sys.exit(0 if all(ok) else 1)


asyncio.run(main())
