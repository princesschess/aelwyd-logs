//! Native side of Sara.
//!
//! The whole app state lives in one JSON file (`~/Documents/Sara/sara-data.json`)
//! so that people *and* AI tools can read and edit it. This module:
//!   * loads / saves that file atomically (write to temp, then rename),
//!   * keeps rolling backups in `~/Documents/Sara/backups/`,
//!   * watches the file and tells the UI when someone else changed it.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

const DATA_FILE: &str = "sara-data.json";
const MAX_BACKUPS: usize = 50;
const BACKUP_EVERY: Duration = Duration::from_secs(60 * 30);

struct AppState {
    /// The exact text we last wrote, so our own saves don't look like outside edits.
    last_written: Mutex<String>,
    last_backup: Mutex<Option<SystemTime>>,
    /// Held so the watcher keeps running for the life of the app.
    _watcher: Mutex<Option<RecommendedWatcher>>,
}

#[derive(Serialize)]
struct DataInfo {
    path: String,
    folder: String,
    content: Option<String>,
}

fn data_dir() -> Result<PathBuf, String> {
    if let Ok(custom) = std::env::var("SARA_DATA_DIR") {
        return Ok(PathBuf::from(custom));
    }
    let docs = dirs::document_dir()
        .or_else(|| dirs::home_dir().map(|h| h.join("Documents")))
        .ok_or("Could not find your Documents folder")?;
    Ok(docs.join("Sara"))
}

fn data_path() -> Result<PathBuf, String> {
    Ok(data_dir()?.join(DATA_FILE))
}

fn ensure_dirs() -> Result<(), String> {
    let dir = data_dir()?;
    fs::create_dir_all(dir.join("backups")).map_err(|e| e.to_string())
}

fn backup(state: &AppState) -> Result<(), String> {
    let path = data_path()?;
    if !path.exists() {
        return Ok(());
    }
    let mut last = state.last_backup.lock().unwrap();
    let due = match *last {
        None => true,
        Some(t) => t.elapsed().unwrap_or(BACKUP_EVERY) >= BACKUP_EVERY,
    };
    if !due {
        return Ok(());
    }
    let dir = data_dir()?.join("backups");
    let stamp = chrono::Local::now().format("%Y-%m-%d_%H%M%S");
    fs::copy(&path, dir.join(format!("sara-data_{stamp}.json"))).map_err(|e| e.to_string())?;
    *last = Some(SystemTime::now());

    // Keep only the newest MAX_BACKUPS files.
    let mut files: Vec<_> = fs::read_dir(&dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().starts_with("sara-data_"))
        .collect();
    files.sort_by_key(|e| e.file_name());
    if files.len() > MAX_BACKUPS {
        for old in &files[..files.len() - MAX_BACKUPS] {
            let _ = fs::remove_file(old.path());
        }
    }
    Ok(())
}

#[tauri::command]
fn load_data(state: State<AppState>) -> Result<DataInfo, String> {
    ensure_dirs()?;
    let path = data_path()?;
    let content = if path.exists() {
        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        *state.last_written.lock().unwrap() = text.clone();
        Some(text)
    } else {
        None
    };
    Ok(DataInfo {
        path: path.to_string_lossy().into(),
        folder: data_dir()?.to_string_lossy().into(),
        content,
    })
}

#[tauri::command]
fn save_data(content: String, state: State<AppState>) -> Result<(), String> {
    ensure_dirs()?;
    // Refuse to write something that isn't valid JSON, so a bug can never corrupt the file.
    serde_json::from_str::<serde_json::Value>(&content).map_err(|e| format!("Invalid JSON: {e}"))?;
    backup(&state)?;
    let path = data_path()?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, &content).map_err(|e| e.to_string())?;
    *state.last_written.lock().unwrap() = content;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn reveal_data_folder() -> Result<(), String> {
    let dir = data_dir()?;
    std::process::Command::new("open")
        .arg(dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Opens the Mac print dialog for the window (which also offers "Save as PDF").
#[tauri::command]
fn print_page(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(|e| e.to_string())
}

/// Hands a note to Apple Notes (one-way) using AppleScript.
#[tauri::command]
fn send_to_apple_notes(title: String, body: String) -> Result<(), String> {
    fn esc(s: &str) -> String {
        s.replace('\\', "\\\\").replace('"', "\\\"")
    }
    let html_body = esc(&body).replace('\n', "<br>");
    let script = format!(
        "tell application \"Notes\" to make new note with properties {{name:\"{}\", body:\"<h1>{}</h1>{}\"}}",
        esc(&title),
        esc(&title),
        html_body
    );
    let out = std::process::Command::new("osascript")
        .arg("-e")
        .arg(script)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).into())
    }
}

fn start_watcher(app: &AppHandle) -> Result<RecommendedWatcher, String> {
    let handle = app.clone();
    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(event) = res else { return };
        if !event.paths.iter().any(|p| p.file_name().map_or(false, |n| n == DATA_FILE)) {
            return;
        }
        let Ok(path) = data_path() else { return };
        // Give the other writer a moment to finish.
        std::thread::sleep(Duration::from_millis(120));
        let Ok(text) = fs::read_to_string(&path) else { return };
        let state = handle.state::<AppState>();
        let mut last = state.last_written.lock().unwrap();
        if *last == text {
            return; // our own save
        }
        if serde_json::from_str::<serde_json::Value>(&text).is_err() {
            return; // half-written or broken edit; wait for the next change
        }
        *last = text.clone();
        let _ = handle.emit("data-changed", text);
    })
    .map_err(|e| e.to_string())?;
    watcher
        .watch(&data_dir()?, RecursiveMode::NonRecursive)
        .map_err(|e| e.to_string())?;
    Ok(watcher)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState {
            last_written: Mutex::new(String::new()),
            last_backup: Mutex::new(None),
            _watcher: Mutex::new(None),
        })
        .setup(|app| {
            ensure_dirs().map_err(|e| e.to_string())?;
            match start_watcher(app.handle()) {
                Ok(w) => *app.state::<AppState>()._watcher.lock().unwrap() = Some(w),
                Err(e) => eprintln!("File watcher unavailable: {e}"),
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_data,
            save_data,
            reveal_data_folder,
            print_page,
            send_to_apple_notes
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sara");
}
