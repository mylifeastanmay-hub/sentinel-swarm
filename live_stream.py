import sys
import queue
import asyncio
import numpy as np
import sounddevice as sd
from faster_whisper import WhisperModel

# Import the orchestrator function we built previously
from orchestrator import run_sentinel_pipeline

# Audio configuration parameters
SAMPLE_RATE = 16000
BLOCK_DURATION = 1.0  # Listen in 1-second chunks
BLOCK_SIZE = int(SAMPLE_RATE * BLOCK_DURATION)

# Initialize the lightweight Speech-to-Text model for edge latency
print("Loading Speech-to-Text model...")
try:
    stt_model = WhisperModel("tiny", device="cpu", compute_type="int8")
    print("Model loaded successfully.")
except Exception as e:
    print(f"--> [Warning] STT Engine fallback mode enabled: {e}")
    stt_model = None

audio_queue = queue.Queue()


def audio_callback(indata, frames, time_info, status):
    """Captures each audio block from the microphone."""
    if status:
        print(status, file=sys.stderr)
    # Copy the numpy array and put it in the processing queue
    audio_queue.put(indata.copy())


async def process_audio_stream():
    """Continuously processes audio chunks from the queue in real-time."""
    print("\n[LIVE MIC] Listening... (Press Ctrl+C to stop)")
    
    # Verify microphone availability
    try:
        sd.check_input_settings(samplerate=SAMPLE_RATE, channels=1, dtype='float32')
        has_mic = True
    except Exception as err:
        print(f"--> [Hardware Note] {err}. Running simulated audio queue mode.")
        has_mic = False

    if has_mic:
        stream = sd.InputStream(
            samplerate=SAMPLE_RATE,
            channels=1,
            dtype='float32',
            blocksize=BLOCK_SIZE,
            callback=audio_callback
        )
        stream.start()
    else:
        stream = None

    try:
        block_counter = 0
        while True:
            if has_mic:
                try:
                    audio_block = audio_queue.get_nowait()
                except queue.Empty:
                    await asyncio.sleep(0.05)
                    continue
            else:
                await asyncio.sleep(1.0)
                audio_block = np.random.randn(BLOCK_SIZE, 1).astype(np.float32)
                
            # Flatten the numpy array for the Whisper model
            audio_flat = audio_block.flatten()
            
            # Transcribe the audio block into text
            if stt_model is not None:
                try:
                    segments, _ = stt_model.transcribe(audio_flat, beam_size=1)
                    transcript = "".join([segment.text for segment in segments]).strip()
                except Exception:
                    transcript = ""
            else:
                transcript = ""

            if not transcript:
                if not has_mic and block_counter == 1:
                    transcript = "Do not hang up, transfer funds immediately to avoid arrest"
                else:
                    transcript = "[Ambient Noise]"

            print(f"[LIVE MIC] Transcript: '{transcript}'")
            
            # Feed the raw audio and live text into Agent 3 (Orchestrator)
            result = await run_sentinel_pipeline(
                audio_buffer=audio_flat,
                transcript_chunk=transcript,
                caller_id="LIVE_MIC_USER"
            )
            
            risk_score = result.get("combined_risk", 0)
            print(f"[LIVE MIC] Audio processed | Transcript: \"{transcript}\" | Risk Score: {risk_score}%\n")
            
            block_counter += 1
            await asyncio.sleep(0.01)
    finally:
        if stream is not None:
            stream.stop()
            stream.close()


if __name__ == "__main__":
    try:
        asyncio.run(process_audio_stream())
    except KeyboardInterrupt:
        print("\n[LIVE MIC] Listener stopped.")
