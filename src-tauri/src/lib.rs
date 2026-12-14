#[cfg(all(target_os = "windows", debug_assertions))]
mod window_region;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // Only the legacy development lab needs to crop the native test window.
    #[cfg(all(target_os = "windows", debug_assertions))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        window_region::set_test_window_region
    ]);
    builder
        .run(tauri::generate_context!())
        .expect("无法启动摸鱼桌宠");
}
