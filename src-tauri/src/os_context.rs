use serde::Serialize;
use std::process::Command;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OsContext {
    pub window_title: String,
    pub app_name: String,
    pub clipboard_kind: String,
    pub platform: String,
    pub source: String,
}

fn classify_clipboard(text: &str) -> String {
    let value = text.trim();
    if value.is_empty() {
        return "empty".into();
    }
    if value.starts_with("http://") || value.starts_with("https://") {
        return "url".into();
    }
    if value.parse::<f64>().is_ok() {
        return "number".into();
    }
    let lower = value.to_lowercase();
    if lower.contains("function ")
        || lower.contains("const ")
        || lower.contains("import ")
        || value.contains('{')
        || value.contains("=>")
    {
        return "code".into();
    }
    "text".into()
}

fn run_stdout(program: &str, args: &[&str]) -> String {
    Command::new(program)
        .args(args)
        .output()
        .ok()
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .unwrap_or_default()
        .trim()
        .to_string()
}

#[cfg(target_os = "macos")]
fn read_native() -> (String, String, String) {
    let app_name = run_stdout(
        "osascript",
        &[
            "-e",
            "tell application \"System Events\" to get name of first application process whose frontmost is true",
        ],
    );
    let window_title = run_stdout(
        "osascript",
        &[
            "-e",
            "tell application \"System Events\" to get title of front window of (first application process whose frontmost is true)",
        ],
    );
    let clipboard = run_stdout("pbpaste", &[]);
    (window_title, app_name, clipboard)
}

#[cfg(target_os = "windows")]
fn read_native() -> (String, String, String) {
    let script = r#"
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TelepathyWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$hwnd = [TelepathyWin]::GetForegroundWindow()
$title = New-Object System.Text.StringBuilder 512
[void][TelepathyWin]::GetWindowText($hwnd, $title, $title.Capacity)
$pid = 0
[void][TelepathyWin]::GetWindowThreadProcessId($hwnd, [ref]$pid)
$app = ""
try { $app = (Get-Process -Id $pid).ProcessName } catch {}
$clip = ""
try { $clip = Get-Clipboard -Raw } catch {}
Write-Output ($title.ToString())
Write-Output $app
Write-Output $clip
"#;
    let output = run_stdout("powershell", &["-NoProfile", "-Command", script]);
    let mut lines = output.lines();
    let window_title = lines.next().unwrap_or("").to_string();
    let app_name = lines.next().unwrap_or("").to_string();
    let clipboard = lines.collect::<Vec<_>>().join("\n");
    (window_title, app_name, clipboard)
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn read_native() -> (String, String, String) {
    (
        "Telepathy desktop".into(),
        "Telepathy".into(),
        String::new(),
    )
}

#[tauri::command]
pub fn get_os_context() -> OsContext {
    let (window_title, app_name, clipboard) = read_native();
    OsContext {
        clipboard_kind: classify_clipboard(&clipboard),
        window_title,
        app_name,
        platform: std::env::consts::OS.to_string(),
        source: "native".into(),
    }
}
