// Fallback for custom whole words outside the bundled vocabulary.
const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text, { rate = 0.8, pitch = 1.1 } = {}) {
  if (!supported || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = rate;
  utterance.pitch = pitch;
  window.speechSynthesis.speak(utterance);
}
