import type { ClipboardKind, OsContextSnapshot } from './types'
import { browserFallbackContext, classifyClipboard } from './osContext'

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export async function readOsContext(): Promise<OsContextSnapshot> {
  if (!isTauriRuntime()) {
    let clipboard = ''
    try {
      clipboard = await navigator.clipboard.readText()
    } catch {
      clipboard = ''
    }
    return browserFallbackContext(clipboard)
  }
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const native = await invoke<{
      windowTitle: string
      appName: string
      clipboardKind: string
      platform: string
      source: string
    }>('get_os_context')
    const kind = native.clipboardKind
    const clipboardKind: ClipboardKind =
      kind === 'code' || kind === 'url' || kind === 'text' || kind === 'number' || kind === 'empty'
        ? kind
        : classifyClipboard('')
    return {
      windowTitle: native.windowTitle,
      appName: native.appName,
      clipboardKind,
      platform: native.platform,
      source: 'native',
    }
  } catch {
    return browserFallbackContext('')
  }
}

export async function setHudWindow(enabled: boolean): Promise<void> {
  await setWindowChrome({ alwaysOnTop: enabled, frameless: enabled })
}

export async function setWindowChrome(options: { alwaysOnTop: boolean; frameless: boolean }): Promise<void> {
  if (!isTauriRuntime()) return
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  const win = getCurrentWindow()
  await win.setAlwaysOnTop(options.alwaysOnTop)
  await win.setDecorations(!options.frameless)
}

export async function registerHudShortcut(onToggle: () => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined
  const { register, unregister } = await import('@tauri-apps/plugin-global-shortcut')
  const shortcut = 'CommandOrControl+Shift+Space'
  await register(shortcut, (event) => {
    if (event.state === 'Pressed') onToggle()
  })
  return () => {
    void unregister(shortcut)
  }
}
