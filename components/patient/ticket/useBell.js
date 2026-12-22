import { useEffect, useState } from 'react';

const RING_EVERY = 4000;
const TONES = [880, 660, 880]; // how high each beep is

// One for the whole page. A browser lets it make sound only after the person taps something.
let audio = null;

/**
 * The sound for "It is your turn". It rings again and again while `isRinging` is true.
 * `turnOn` must run on a tap, and plays the sound once so that the person knows it.
 */
export function useBell(isRinging) {
  const [isOn, setIsOn] = useState(() => audio?.state === 'running');

  useEffect(() => {
    if (!isRinging) return undefined;
    ring();
    const timer = setInterval(ring, RING_EVERY);
    return () => clearInterval(timer);
  }, [isRinging]);

  async function turnOn() {
    audio ??= new AudioContext();
    await audio.resume();
    ring();
    setIsOn(true);
  }

  return { isOn, turnOn };
}

function ring() {
  navigator.vibrate?.([300, 150, 300]);
  if (audio?.state !== 'running') return;
  TONES.forEach((tone, index) => beep(tone, audio.currentTime + index * 0.3));
}

function beep(tone, startsAt) {
  const sound = audio.createOscillator();
  const volume = audio.createGain();
  sound.frequency.value = tone;
  // Fading out stops a click at the end of each beep.
  volume.gain.setValueAtTime(0.4, startsAt);
  volume.gain.exponentialRampToValueAtTime(0.001, startsAt + 0.28);
  sound.connect(volume).connect(audio.destination);
  sound.start(startsAt);
  sound.stop(startsAt + 0.3);
}
