import argparse
import json
import subprocess
import sys
import numpy as np
from faster_whisper import WhisperModel

# Forzar UTF-8 en Windows para evitar problemas de codificación
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


def load_model(model_size: str):
    try:
        model = WhisperModel(model_size, device="cuda", compute_type="float16")
        return model, "cuda"
    except Exception:
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        return model, "cpu"


def decode_audio_ffmpeg(input_path: str) -> np.ndarray:
    """Decodifica cualquier audio/video a float32 mono 16kHz usando FFmpeg."""
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-threads",
        "0",
        "-i",
        input_path,
        "-f",
        "f32le",
        "-acodec",
        "pcm_f32le",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-",
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.returncode != 0:
        err_msg = proc.stderr.decode("utf-8", errors="ignore")[-800:]
        raise RuntimeError(f"FFmpeg no pudo decodificar el audio: {err_msg}")
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def split_words_into_short_subtitles(words, max_duration=2.0, max_chars=32, max_words=5):
    """Agrupa palabras en bloques cortos (~2s, máx 5 palabras / 32 caracteres)."""
    blocks = []
    cur_words = []
    cur_start = None

    def flush():
        nonlocal cur_words, cur_start
        if not cur_words:
            return
        text = "".join(w.word for w in cur_words).strip()
        start = float(cur_start)
        end = float(cur_words[-1].end)
        if end <= start:
            end = start + 0.4
        if text:
            blocks.append({
                "start": round(start, 3),
                "end": round(end, 3),
                "text": text,
            })
        cur_words = []
        cur_start = None

    for w in words:
        w_text = w.word
        if not w_text.strip():
            continue

        if cur_start is None:
            cur_start = w.start

        cur_words.append(w)
        joined = "".join(x.word for x in cur_words).strip()
        duration = float(w.end) - float(cur_start)
        ends_sentence = joined.endswith((".", "!", "?", ",", ";"))

        if (
            duration >= max_duration
            or len(cur_words) >= max_words
            or len(joined) >= max_chars
            or (ends_sentence and len(cur_words) >= 2)
        ):
            flush()

    flush()
    return blocks


def main():
    parser = argparse.ArgumentParser(description="Local Whisper transcription to JSON")
    parser.add_argument("--input", required=True, help="Path to audio/video file")
    parser.add_argument("--model", default="small", help="Whisper model size (tiny, base, small, medium)")
    parser.add_argument("--language", default="auto", help="Language code (es, en, auto)")
    args = parser.parse_args()

    print(
        json.dumps({"type": "status", "message": "Preparando audio..."}),
        file=sys.stderr,
        flush=True,
    )
    audio = decode_audio_ffmpeg(args.input)
    if audio.size == 0:
        print(json.dumps({"language": "unknown", "segments": []}))
        return

    print(
        json.dumps({"type": "status", "message": f"Cargando modelo Whisper ({args.model})..."}),
        file=sys.stderr,
        flush=True,
    )
    model, device = load_model(args.model)
    print(
        json.dumps({"type": "status", "message": f"Transcribiendo en {device.upper()}..."}),
        file=sys.stderr,
        flush=True,
    )

    lang = None if args.language == "auto" else args.language
    segments, info = model.transcribe(
        audio,
        language=lang,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=350),
        word_timestamps=True,
    )

    results = []
    for seg in segments:
        if getattr(seg, "words", None):
            results.extend(split_words_into_short_subtitles(seg.words))
        else:
            text = seg.text.strip()
            if text:
                results.append({
                    "start": round(float(seg.start), 3),
                    "end": round(float(seg.end), 3),
                    "text": text,
                })

    # ensure_ascii=True evita cualquier corrupción de tildes/ñ en pipes de Windows
    print(json.dumps({"language": info.language, "segments": results}, ensure_ascii=True))


if __name__ == "__main__":
    main()
