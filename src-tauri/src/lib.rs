mod os_context;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![os_context::get_os_context])
        .run(tauri::generate_context!())
        .expect("error while running Telepathy");
}
