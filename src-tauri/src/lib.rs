#[cfg(target_os = "windows")]
mod window_region;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(all(target_os = "windows", not(debug_assertions)))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        window_region::set_pet_window_region
    ]);
    #[cfg(all(target_os = "windows", debug_assertions))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        window_region::set_pet_window_region,
        window_region::set_test_window_region
    ]);
    builder
        .run(tauri::generate_context!())
        .expect("无法启动摸鱼桌宠");
}
