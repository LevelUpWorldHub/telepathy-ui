export interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}

export interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

interface SpeechWindow {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

export function speechSupported(): boolean {
  if (typeof window === 'undefined') return false
  const speechWindow = window as unknown as SpeechWindow
  return Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition)
}

export function createSpeechRecognizer(lang = 'en-US', continuous = true): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null
  const speechWindow = window as unknown as SpeechWindow
  const Ctor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.continuous = continuous
  recognition.interimResults = true
  recognition.lang = lang
  return recognition
}

export function readTranscript(event: SpeechRecognitionEventLike): { text: string; finalText: string } {
  let text = ''
  let finalText = ''
  for (let i = event.resultIndex; i < event.results.length; i += 1) {
    const result = event.results[i]
    const piece = result?.[0]?.transcript ?? ''
    text += piece
    if (result?.isFinal) finalText += piece
  }
  return { text: text.trim(), finalText: finalText.trim() }
}
