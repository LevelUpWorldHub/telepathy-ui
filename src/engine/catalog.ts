import type { ContextId, IntentDefinition } from './types'

export const CONTEXTS: Array<{ id: ContextId; label: string; blurb: string }> = [
  {
    id: 'engineering',
    label: 'Engineering',
    blurb: 'Build, review, and ship with fail-closed deploys.',
  },
  {
    id: 'trading',
    label: 'Trading Desk',
    blurb: 'Read the book freely. Gate every order.',
  },
  {
    id: 'writing',
    label: 'Writing / Docs',
    blurb: 'Draft, structure, and review documents without leaving the page.',
  },
  {
    id: 'homelab',
    label: 'Home Lab (Mac + Windows)',
    blurb: 'Cross-OS workspace control for the lab bench.',
  },
  {
    id: 'pitch',
    label: 'Investor Pitch',
    blurb: 'Guided demo of honest multi-modal intent.',
  },
]

export const INTENTS: IntentDefinition[] = [
  {
    id: 'open-failing-test',
    title: 'Open failing test',
    detail: 'Jump to the hottest red spec in the active workspace.',
    risk: 'safe',
    contexts: ['engineering'],
    keywords: ['test', 'failing', 'spec', 'red'],
    prior: { engineering: 0.86 },
  },
  {
    id: 'review-pr',
    title: 'Review pull request',
    detail: 'Open the current PR diff and comment thread.',
    risk: 'safe',
    contexts: ['engineering'],
    keywords: ['review', 'pull', 'pr', 'diff'],
    prior: { engineering: 0.8 },
  },
  {
    id: 'jump-error',
    title: 'Jump to compiler error',
    detail: 'Focus the first TypeScript or bundler diagnostic.',
    risk: 'safe',
    contexts: ['engineering', 'homelab'],
    keywords: ['error', 'compiler', 'typescript', 'jump'],
    prior: { engineering: 0.74, homelab: 0.4 },
  },
  {
    id: 'run-local-build',
    title: 'Run local build',
    detail: 'Start a read-only local production build.',
    risk: 'safe',
    contexts: ['engineering', 'homelab'],
    keywords: ['build', 'compile', 'vite'],
    prior: { engineering: 0.7, homelab: 0.55 },
  },
  {
    id: 'deploy-staging',
    title: 'Deploy to staging',
    detail: 'High-consequence release action. Always gated.',
    risk: 'high',
    contexts: ['engineering', 'homelab'],
    keywords: ['deploy', 'staging', 'release'],
    prior: { engineering: 0.48, homelab: 0.42 },
  },
  {
    id: 'merge-pr',
    title: 'Merge pull request',
    detail: 'High-consequence merge. Always gated.',
    risk: 'high',
    contexts: ['engineering'],
    keywords: ['merge', 'land'],
    prior: { engineering: 0.44 },
  },
  {
    id: 'refresh-blotter',
    title: 'Refresh blotter',
    detail: 'Reload positions and working orders.',
    risk: 'safe',
    contexts: ['trading'],
    keywords: ['blotter', 'refresh', 'positions'],
    prior: { trading: 0.88 },
  },
  {
    id: 'inspect-risk',
    title: 'Inspect risk limits',
    detail: 'Open the live risk and exposure panel.',
    risk: 'safe',
    contexts: ['trading'],
    keywords: ['risk', 'limits', 'exposure'],
    prior: { trading: 0.82 },
  },
  {
    id: 'open-watchlist',
    title: 'Open watchlist',
    detail: 'Focus the active symbol watchlist.',
    risk: 'safe',
    contexts: ['trading'],
    keywords: ['watchlist', 'symbols', 'ticker'],
    prior: { trading: 0.76 },
  },
  {
    id: 'execute-trade',
    title: 'Execute trade',
    detail: 'High-consequence order. Always gated.',
    risk: 'high',
    contexts: ['trading'],
    keywords: ['trade', 'buy', 'sell', 'order', 'execute'],
    prior: { trading: 0.5 },
  },
  {
    id: 'send-desk-message',
    title: 'Send external message',
    detail: 'High-consequence outbound desk message. Always gated.',
    risk: 'high',
    contexts: ['trading', 'pitch', 'engineering'],
    keywords: ['send', 'message', 'email', 'external'],
    prior: { trading: 0.4, pitch: 0.36, engineering: 0.28 },
  },
  {
    id: 'switch-mac',
    title: 'Focus Mac workspace',
    detail: 'Bring the macOS lab surface forward.',
    risk: 'safe',
    contexts: ['homelab'],
    keywords: ['mac', 'macos', 'apple'],
    prior: { homelab: 0.84 },
  },
  {
    id: 'switch-windows',
    title: 'Focus Windows workspace',
    detail: 'Bring the Windows 11 lab surface forward.',
    risk: 'safe',
    contexts: ['homelab'],
    keywords: ['windows', 'win11', 'pc'],
    prior: { homelab: 0.82 },
  },
  {
    id: 'check-nodes',
    title: 'Check lab node health',
    detail: 'Read CPU, disk, and agent heartbeats.',
    risk: 'safe',
    contexts: ['homelab'],
    keywords: ['health', 'nodes', 'status'],
    prior: { homelab: 0.78 },
  },
  {
    id: 'sync-notes',
    title: 'Sync lab notes',
    detail: 'Open the latest bench notes.',
    risk: 'safe',
    contexts: ['homelab'],
    keywords: ['notes', 'sync', 'bench'],
    prior: { homelab: 0.66 },
  },
  {
    id: 'open-draft',
    title: 'Open current draft',
    detail: 'Focus the active document or note.',
    risk: 'safe',
    contexts: ['writing'],
    keywords: ['draft', 'doc', 'document', 'open'],
    prior: { writing: 0.88 },
  },
  {
    id: 'insert-heading',
    title: 'Insert heading',
    detail: 'Add a section heading at the caret.',
    risk: 'safe',
    contexts: ['writing'],
    keywords: ['heading', 'section', 'title'],
    prior: { writing: 0.8 },
  },
  {
    id: 'summarize-selection',
    title: 'Summarize selection',
    detail: 'Create a local summary of the selected passage.',
    risk: 'safe',
    contexts: ['writing'],
    keywords: ['summarize', 'summary', 'selection'],
    prior: { writing: 0.76 },
  },
  {
    id: 'save-doc',
    title: 'Save document',
    detail: 'Write the current draft to disk.',
    risk: 'safe',
    contexts: ['writing'],
    keywords: ['save', 'write'],
    prior: { writing: 0.7 },
  },
  {
    id: 'share-doc',
    title: 'Send external message',
    detail: 'High-consequence outbound share. Always gated.',
    risk: 'high',
    contexts: ['writing'],
    keywords: ['share', 'send', 'email', 'publish'],
    prior: { writing: 0.4 },
  },
  {
    id: 'advance-pitch',
    title: 'Advance pitch step',
    detail: 'Move the investor walkthrough forward.',
    risk: 'safe',
    contexts: ['pitch'],
    keywords: ['next', 'advance', 'pitch', 'continue'],
    prior: { pitch: 0.9 },
  },
  {
    id: 'show-fusion',
    title: 'Show live sensor fusion',
    detail: 'Highlight the six-channel fusion panel.',
    risk: 'safe',
    contexts: ['pitch'],
    keywords: ['fusion', 'sensors', 'camera', 'bci'],
    prior: { pitch: 0.84 },
  },
  {
    id: 'show-safety',
    title: 'Show fail-closed rail',
    detail: 'Demonstrate gated high-stakes approval.',
    risk: 'safe',
    contexts: ['pitch'],
    keywords: ['safety', 'gate', 'approve', 'fail'],
    prior: { pitch: 0.8 },
  },
  {
    id: 'show-deploy',
    title: 'Show cross-OS deployment',
    detail: 'Open the Windows 11 and macOS packaging story.',
    risk: 'safe',
    contexts: ['pitch'],
    keywords: ['windows', 'macos', 'tauri', 'deploy'],
    prior: { pitch: 0.74 },
  },
]

export function intentsForContext(context: ContextId): IntentDefinition[] {
  return INTENTS.filter((intent) => intent.contexts.includes(context))
}

export function contextLabel(context: ContextId): string {
  switch (context) {
    case 'engineering':
      return 'Engineering'
    case 'trading':
      return 'Trading Desk'
    case 'writing':
      return 'Writing / Docs'
    case 'homelab':
      return 'Home Lab (Mac + Windows)'
    case 'pitch':
      return 'Investor Pitch'
    default: {
      const exhaustive: never = context
      return exhaustive
    }
  }
}
