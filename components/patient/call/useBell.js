import { useEffect, useState } from 'react';

const RING_EVERY = 4000;
const TONES = [880, 660, 880]; // how high each beep is

// One for all pages. A browser lets it make sound only after the person taps something.
let audio = null;

/**
 * The sound for "It is your turn". It rings again and again while `isRinging` is true.
 * Any tap on the page turns the sound on. `play` lets the person hear it once.
 */
export function useBell(isRinging) {
  const [isOn, setIsOn] = useState(() => audio?.state === 'running');

  useEffect(() => {
    if (isOn) return undefined;
    const turnOn = () => wakeUp().then(setIsOn);
    document.addEventListener('click', turnOn);
    return () => document.removeEventListener('click', turnOn);
  }, [isOn]);

  useEffect(() => {
    if (!isRinging) return undefined;
    ring();
    const timer = setInterval(ring, RING_EVERY);
    return () => clearInterval(timer);
  }, [isRinging]);

  async function play() {
    setIsOn(await wakeUp());
    ring();
  }

  return { isOn, play };
}

/** Says whether there will be sound. It must run on a tap. */
async function wakeUp() {
  audio ??= new AudioContext();
  await audio.resume();
  return audio.state === 'running';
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
