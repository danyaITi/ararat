"""Generate missing Gor audio only. Existing approved takes are preserved."""
import base64
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".tts"))
import lameenc
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig


def synthesize(voice, word):
    text = re.sub("[՛՜՞։]", "", word) + ("?" if "՞" in word else ".")
    if not text.startswith("Իսկ ես "):
        text = re.sub(r" ե(ս|մ|նք|ք|ն)(?=\s|[?.՝,])", r" է\1", text)
    pace = 1.22 if " ես" in word else 1.13
    if word == "Իմ անունը Անի է":
        text, pace = "Իմ անունը, Անի է.", 1.42
    config = SynthesisConfig(length_scale=pace, noise_w_scale=0.35)
    samples = np.concatenate([c.audio_int16_array for c in voice.synthesize(text, syn_config=config)])
    if len(samples) <= 2000 or np.abs(samples.astype(float)).max() <= 2000:
        raise ValueError(f"Short or silent recording: {word}")
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(64)
    encoder.set_in_sample_rate(22050)
    encoder.set_channels(1)
    encoder.set_quality(2)
    raw = encoder.encode(np.pad(samples, (1300, 3000)).tobytes()) + encoder.flush()
    return base64.b64encode(raw).decode("ascii")


def main():
    script = """const data = require('fs').readFileSync('public/data.js','utf8')
    const rows = require('vm').runInNewContext(data+';lessons')
    process.stdout.write(JSON.stringify(rows))"""
    rows = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))
    model = None
    for level in sorted({lesson["level"] for lesson in rows}):
        path = ROOT / "public" / "audio" / (level + ".json")
        old = json.loads(path.read_text(encoding="utf8")) if path.exists() else {}
        clips = {}
        for lesson in rows:
            if lesson["level"] != level:
                continue
            for word, _, _ in lesson["words"]:
                if word not in old:
                    if model is None:
                        model = PiperVoice.load(str(ROOT / "hy_AM-gor-medium.onnx"))
                    old[word] = synthesize(model, word)
                clips[word] = old[word]
        if len(clips) != len(old) or not path.exists() or json.loads(path.read_text(encoding="utf8")) != clips:
            temp = path.with_suffix(".tmp")
            temp.write_text(json.dumps(clips, ensure_ascii=False, indent=1), encoding="utf8")
            temp.replace(path)
        print(level, len(clips))


if __name__ == "__main__":
    main()
