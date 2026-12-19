export type ChannelId = 'keyboard' | 'hands' | 'gaze' | 'face' | 'voice' | 'bci'

export type CaptureMode = 'off' | 'live' | 'simulated'

export type SourceLabel = 'Live Hardware' | 'Simulated' | 'Off'

export type ContextId = 'engineering' | 'trading' | 'writing' | 'homelab' | 'pitch'

export type IntentRisk = 'safe' | 'high'

export type Zone = 'left' | 'center' | 'right' | 'up' | 'dwell'

export type Gesture = 'none' | 'point' | 'pinch' | 'swipe-left' | 'swipe-right' | 'swipe-up' | 'dwell'

export type PolicyDecision = 'auto' | 'gate' | 'hold' | 'abort'

export type LoopStageId =
  | 'sensors'
  | 'fusion'
  | 'validator'
  | 'gate'
  | 'execution'
  | 'feedback'

export interface IntentHint {
  intentId: string
  score: number
}

export interface ChannelSnapshot {
  id: ChannelId
  enabled: boolean
  mode: CaptureMode
  sourceLabel: SourceLabel
  quality: number
  features: Record<string, number>
  text?: string
  hints: IntentHint[]
  summary: string
  updatedAt: number
}

export interface IntentDefinition {
  id: string
  title: string
  detail: string
  risk: IntentRisk
  contexts: ContextId[]
  keywords: string[]
  prior: Partial<Record<ContextId, number>>
}

export interface RankedIntent {
  intent: IntentDefinition
  confidence: number
  contributions: Array<{ channel: ChannelId; weight: number; hint: number; quality: number }>
  sources: ChannelId[]
}

export interface FusionResult {
  ranked: RankedIntent[]
  equation: string
  activeChannels: ChannelId[]
  fusedAt: number
}

export interface ReasoningCard {
  intentId: string
  title: string
  mechanism: string
  derivation: string
  falsification: string
  liveValues: Record<string, number | string>
}

export interface ValidationResult {
  ok: boolean
  reasons: string[]
  card: ReasoningCard
}

export interface PolicyResult {
  decision: PolicyDecision
  reason: string
  threshold: number
}

export interface AuditEntry {
  id: string
  at: number
  intentId: string
  title: string
  decision: PolicyDecision | 'approved' | 'aborted' | 'executed'
  confidence: number
  note: string
}

export interface LoopStage {
  id: LoopStageId
  label: string
  latencyMs: number
  ok: boolean
}

export interface OrganismTelemetry {
  stages: LoopStage[]
  completionRate: number
  loopLatencyMs: number
  cycles: number
  completed: number
}

export interface KeyboardFeatures {
  wpm: number
  burst: number
  pauseMs: number
  chords: number
  momentum: number
  flow: number
}

export interface PointerFeatures {
  velocity: number
  micro: number
  x: number
  y: number
}

export interface VisionSignals {
  facePresent: boolean
  faceX: number
  faceY: number
  faceW: number
  faceH: number
  yaw: number
  pitch: number
  roll: number
  gazeX: number
  gazeY: number
  blink: boolean
  blinkRate: number
  eyeOpen: number
  focusStability: number
  handPresent: boolean
  handX: number
  handY: number
  gesture: Gesture
  zone: Zone
  motion: number
  dwellMs: number
  pointerVelocity: number
}

export interface EegBands {
  delta: number
  theta: number
  alpha: number
  beta: number
  gamma: number
}

export interface EegPacket {
  type: 'eeg'
  timestamp: number
  channels: number[]
  sampleRate: number
  bands?: EegBands
  focus?: number
  source?: string
}

export interface BciState {
  connected: boolean
  status: 'disconnected' | 'connecting' | 'live' | 'simulated' | 'error'
  endpoint: string
  channels: number[][]
  latest: number[]
  bands: EegBands
  focus: number
  dwell: number
  spike: boolean
  mode: 'relax' | 'focus' | 'spike'
  error: string | null
}

export interface VoiceState {
  supported: boolean
  listening: boolean
  transcript: string
  lastCommand: string
  error: string | null
}

export const CHANNELS: ChannelId[] = ['keyboard', 'hands', 'gaze', 'face', 'voice', 'bci']

export const CHANNEL_LABELS: Record<ChannelId, string> = {
  keyboard: 'Keyboard',
  hands: 'Fingers / Hands',
  gaze: 'Eyes / Gaze',
  face: 'Face / Head',
  voice: 'Voice',
  bci: 'BCI / LSL',
}

export const CHANNEL_WEIGHTS: Record<ChannelId, number> = {
  keyboard: 0.18,
  hands: 0.16,
  gaze: 0.18,
  face: 0.12,
  voice: 0.2,
  bci: 0.16,
}

export const SAFE_AUTO_THRESHOLD = 0.78
export const HOLD_THRESHOLD = 0.42
export const STALE_MS = 1800

export type ClipboardKind = 'code' | 'url' | 'text' | 'number' | 'empty'

export interface OsContextSnapshot {
  windowTitle: string
  appName: string
  clipboardKind: ClipboardKind
  platform: string
  source: 'native' | 'browser-fallback'
}

export interface CalibrationProfile {
  version: 1
  calibratedAt: number
  durationMs: number
  typingWpm: number
  interKeyMs: number
  blinkRate: number
  dwellMs: number
  headYaw: number
  headPitch: number
  headRoll: number
  noiseFloor: number
  autoThreshold: number
  holdThreshold: number
  debounceMs: number
}

export interface PolicyThresholds {
  auto: number
  hold: number
  debounceMs: number
}

export type PluginAdapterId = 'airpods' | 'apple-watch' | 'tobii' | 'openbci' | 'muse' | 'lsl'

export interface TelepathySignalV1 {
  schema: 'telepathy.signal.v1'
  adapter: PluginAdapterId
  timestamp: number
  kind: 'head-nod' | 'gesture' | 'gaze' | 'eeg' | 'battery'
  payload: Record<string, number | string | boolean>
  quality: number
  simulated: boolean
}

export interface PluginAdapterState {
  id: PluginAdapterId
  label: string
  status: 'connected' | 'simulated' | 'offline'
  lastEvent: TelepathySignalV1 | null
}

export interface OllamaState {
  endpoint: string
  model: string
  models: string[]
  reachable: boolean
  latencyMs: number | null
  lastError: string | null
  usingFallback: boolean
}

export interface ReplayEvent {
  t: number
  channel: ChannelId | 'system'
  label: string
  payload: Record<string, number | string>
}

export interface BenchmarkState {
  manualClicks: number
  telepathyActions: number
  clicksSaved: number
  manualMs: number
  telepathyMs: number
  samples: number
}
