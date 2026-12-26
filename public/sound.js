// Chime and Indonesian speech from the browser.
const SPEECH_TIMEOUT_MS = 20_000; // some browsers never report that speech has ended
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let audio;
const getAudio = () => { audio ??= new AudioContext(); return audio; };

/** Browsers block sound until the page is touched, unless Chrome runs with the kiosk option in the README. */
export async function soundAllowed() {
  const context = getAudio();
  // resume() never settles while blocked.
  if (context.state !== 'running') await Promise.race([context.resume(), wait(500)]);
  return context.state === 'running';
}

export async function chime() {
  if (!await soundAllowed()) return;
  const start = audio.currentTime + 0.05;
  for (const [frequency, delay] of [[659, 0], [523, 0.45]]) {
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, start + delay);
    volume.gain.exponentialRampToValueAtTime(0.5, start + delay + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + delay + 1);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(start + delay);
    oscillator.stop(start + delay + 1);
  }
  await wait(1400);
}

/** An Indonesian voice, preferring one installed on the computer so it doesn't depend on the internet. */
export async function indonesianVoice() {
  if (!globalThis.speechSynthesis) return null;
  for (let i = 0; i < 20; i++) {
    const voices = speechSynthesis.getVoices();
    if (voices.length) {
      const matches = voices.filter((v) => /^(id|in)([-_]|$)/i.test(v.lang));
      return matches.find((v) => v.localService) ?? matches[0] ?? null;
    }
    await wait(100); // the voice list loads late
  }
  return null;
}

/** Returns false when there is no Indonesian voice. */
export async function speak(sentence) {
  const voice = await indonesianVoice();
  if (!voice) return false;
  const utterance = new SpeechSynthesisUtterance(sentence);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.9;
  let failure;
  await Promise.race([
    new Promise((resolve) => {
      utterance.onend = resolve;
      utterance.onerror = (event) => { failure = event.error; resolve(); };
      speechSynthesis.speak(utterance);
    }),
    wait(SPEECH_TIMEOUT_MS).then(() => { failure = 'timed out'; }),
  ]);
  if (failure) {
    speechSynthesis.cancel();
    throw new Error(`Speech failed: ${failure}`);
  }
  return true;
}
