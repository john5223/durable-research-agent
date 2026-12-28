export function googleVoices(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice[] {
  return voices.filter((voice) => /\bgoogle\b/i.test(voice.name));
}

export function preferredVoice(
  voices: SpeechSynthesisVoice[],
  language: string
): SpeechSynthesisVoice | undefined {
  const google = googleVoices(voices);
  const googleUK = google.find(
    (voice) => voice.name.trim().toLowerCase() === "google uk english female"
  );
  if (googleUK) return googleUK;
  const candidates = google.length
    ? google
    : voices.filter((voice) => voice.localService);
  if (!candidates.length) return undefined;
  const locale = language.toLowerCase();
  const primaryLanguage = locale.split("-")[0];
  const score = (voice: SpeechSynthesisVoice) => {
    const lang = voice.lang.toLowerCase();
    return (
      (lang === locale ? 8 : lang.split("-")[0] === primaryLanguage ? 4 : 0) +
      (/enhanced|premium|neural|natural/i.test(voice.name) ? 3 : 0)
    );
  };
  return candidates.reduce((best, voice) =>
    score(voice) > score(best) ? voice : best
  );
}
