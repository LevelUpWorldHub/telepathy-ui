import type { ClipboardKind, ContextId, OsContextSnapshot } from './types'

export function classifyClipboard(text: string): ClipboardKind {
  const value = text.trim()
  if (!value) return 'empty'
  if (/^https?:\/\/\S+$/i.test(value)) return 'url'
  if (/^-?\d+(\.\d+)?$/.test(value)) return 'number'
  const codeHints = ['function ', 'const ', 'import ', 'def ', '{', '};', '</', '=>', 'SELECT ']
  if (codeHints.some((hint) => value.includes(hint)) || /\n\s{2,}/.test(value)) return 'code'
  return 'text'
}

export function inferContextFromOs(snapshot: OsContextSnapshot): ContextId | null {
  const haystack = `${snapshot.appName} ${snapshot.windowTitle}`.toLowerCase()
  if (/(cursor|vscode|visual studio|xcode|terminal|iterm|github|gitlab|webpack|vite)/.test(haystack)) {
    return 'engineering'
  }
  if (/(bloomberg|tradingview|thinkorswim|interactive brokers|robinhood|ticker)/.test(haystack)) {
    return 'trading'
  }
  if (/(docs|notion|word|pages|obsidian|bear|draft|manuscript)/.test(haystack)) {
    return 'writing'
  }
  if (/(finder|explorer|lab|ssh|raspberry|proxmox)/.test(haystack)) {
    return 'homelab'
  }
  switch (snapshot.clipboardKind) {
    case 'code':
      return 'engineering'
    case 'number':
      return 'trading'
    case 'url':
      return haystack.includes('docs') ? 'writing' : 'engineering'
    case 'text':
      return 'writing'
    case 'empty':
      return null
    default: {
      const exhaustive: never = snapshot.clipboardKind
      return exhaustive
    }
  }
}

export function browserFallbackContext(clipboardText = ''): OsContextSnapshot {
  return {
    windowTitle: typeof document === 'undefined' ? 'Browser preview' : document.title,
    appName: 'Telepathy Browser Preview',
    clipboardKind: classifyClipboard(clipboardText),
    platform: typeof navigator === 'undefined' ? 'web' : navigator.platform || 'web',
    source: 'browser-fallback',
  }
}

export function simulateOsContext(now: number): OsContextSnapshot {
  const scenes: OsContextSnapshot[] = [
    {
      windowTitle: 'telepathy — Cursor',
      appName: 'Cursor',
      clipboardKind: 'code',
      platform: 'browser-demo',
      source: 'browser-fallback',
    },
    {
      windowTitle: 'Watchlist — TradingView',
      appName: 'TradingView',
      clipboardKind: 'number',
      platform: 'browser-demo',
      source: 'browser-fallback',
    },
    {
      windowTitle: 'Q4 memo — Docs',
      appName: 'Google Docs',
      clipboardKind: 'text',
      platform: 'browser-demo',
      source: 'browser-fallback',
    },
    {
      windowTitle: 'lab-node-02 — Terminal',
      appName: 'Terminal',
      clipboardKind: 'text',
      platform: 'browser-demo',
      source: 'browser-fallback',
    },
  ]
  return scenes[Math.floor(now / 8000) % scenes.length] ?? scenes[0]
}
