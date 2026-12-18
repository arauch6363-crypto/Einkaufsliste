// Spracheingabe über die Web Speech API (Chrome/Android, Safari/iOS).

interface Erkennung {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

type ErkennungKlasse = new () => Erkennung

function klasse(): ErkennungKlasse | null {
  const w = window as unknown as { SpeechRecognition?: ErkennungKlasse; webkitSpeechRecognition?: ErkennungKlasse }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const spracheVerfuegbar = () => klasse() != null

export function zuhoeren(aufText: (text: string) => void, aufEnde: (fehler?: string) => void): () => void {
  const K = klasse()
  if (!K) {
    aufEnde('Spracheingabe wird von diesem Browser nicht unterstützt.')
    return () => {}
  }
  const e = new K()
  e.lang = 'de-DE'
  e.interimResults = false
  e.continuous = false
  e.onresult = (ev) => {
    const text = Array.from(ev.results).map((r) => r[0].transcript).join(' ')
    aufText(text)
  }
  e.onerror = (ev) => aufEnde(ev.error === 'no-speech' ? undefined : `Spracheingabe: ${ev.error}`)
  e.onend = () => aufEnde()
  e.start()
  return () => e.stop()
}
