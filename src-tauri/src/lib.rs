//! Native side of The Aelwyd Logs (macOS + Windows).
//!
//! The whole app state lives in one JSON file so that people *and* AI tools can
//! read and edit it. Default location: `Documents/Aelwyd/aelwyd-data.json`.
//! The folder can be changed (e.g. to OneDrive/Dropbox/iCloud Drive) and the
//! choice is remembered in the app's config folder.
//!
//! This module:
//!   * loads / saves the data file atomically (write to temp, then rename),
//!   * keeps rolling backups in `<data folder>/backups/`,
//!   * watches the file and tells the UI when someone else changed it,
//!   * saves exports through a native "Save as" dialog,
//!   * prints, and (macOS only) hands notes to Apple Notes.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

const DATA_FILE: &str = "aelwyd-data.json";
const MAX_BACKUPS: usize = 50;
const BACKUP_EVERY: Duration = Duration::from_secs(60 * 30);

struct AppState {
    data_dir: Mutex<PathBuf>,
    /// The exact text we last wrote, so our own saves don't look like outside edits.
    last_written: Mutex<String>,
    last_backup: Mutex<Option<SystemTime>>,
    watcher: Mutex<Option<RecommendedWatcher>>,
}

#[derive(Serialize, Deserialize, Default)]
struct Config {
    #[serde(rename = "dataDir", skip_serializing_if = "Option::is_none")]
    data_dir: Option<String>,
}

#[derive(Serialize)]
struct DataInfo {
    path: String,
    folder: String,
    content: Option<String>,
    platform: &'static str,
    #[serde(rename = "isDefaultFolder")]
    is_default_folder: bool,
    #[serde(rename = "migratedFrom", skip_serializing_if = "Option::is_none")]
    migrated_from: Option<String>,
}

fn platform() -> &'static str {
    if cfg!(target_os = "macos") {
        "macos"
    } else if cfg!(target_os = "windows") {
        "windows"
    } else {
        "linux"
    }
}

fn documents() -> Result<PathBuf, String> {
    dirs::document_dir()
        .or_else(|| dirs::home_dir().map(|h| h.join("Documents")))
        .ok_or_else(|| "Could not find your Documents folder".into())
}

fn default_dir() -> Result<PathBuf, String> {
    if let Ok(custom) = std::env::var("AELWYD_DATA_DIR") {
        return Ok(PathBuf::from(custom));
    }
    Ok(documents()?.join("Aelwyd"))
}

fn config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("config.json"))
}

fn read_config(app: &AppHandle) -> Config {
    config_path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

fn write_config(app: &AppHandle, cfg: &Config) -> Result<(), String> {
    let p = config_path(app).ok_or("No config folder")?;
    if let Some(parent) = p.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(p, serde_json::to_string_pretty(cfg).unwrap()).map_err(|e| e.to_string())
}

fn initial_dir(app: &AppHandle) -> Result<PathBuf, String> {
    match read_config(app).data_dir {
        Some(d) if !d.is_empty() => Ok(PathBuf::from(d)),
        _ => default_dir(),
    }
}

fn data_dir(state: &AppState) -> PathBuf {
    state.data_dir.lock().unwrap().clone()
}

fn ensure_dirs(dir: &Path) -> Result<(), String> {
    fs::create_dir_all(dir.join("backups")).map_err(|e| e.to_string())
}

/// One-time move from the app's previous name ("Sara": Documents/Sara/sara-data.json).
fn migrate_old(dir: &Path) -> Option<String> {
    let new_file = dir.join(DATA_FILE);
    if new_file.exists() {
        return None;
    }
    let old = documents().ok()?.join("Sara").join("sara-data.json");
    if !old.exists() {
        return None;
    }
    let text = fs::read_to_string(&old).ok()?;
    let mut v: serde_json::Value = serde_json::from_str(&text).ok()?;
    if let Some(obj) = v.as_object_mut() {
        obj.insert("app".into(), serde_json::Value::String("aelwyd".into()));
    }
    fs::create_dir_all(dir.join("backups")).ok()?;
    fs::write(&new_file, serde_json::to_string_pretty(&v).ok()?).ok()?;
    Some(old.to_string_lossy().into())
}

fn write_backup(dir: &Path, label: &str) -> Result<PathBuf, String> {
    let file = dir.join(DATA_FILE);
    let backups = dir.join("backups");
    fs::create_dir_all(&backups).map_err(|e| e.to_string())?;
    let stamp = chrono::Local::now().format("%Y-%m-%d_%H%M%S");
    let target = backups.join(format!("aelwyd-data_{stamp}{label}.json"));
    fs::copy(&file, &target).map_err(|e| e.to_string())?;

    // Keep only the newest MAX_BACKUPS automatic backups (manual ones are kept).
    let mut files: Vec<_> = fs::read_dir(&backups)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| {
            let n = e.file_name().to_string_lossy().to_string();
            n.starts_with("aelwyd-data_") && !n.contains("_manual")
        })
        .collect();
    files.sort_by_key(|e| e.file_name());
    if files.len() > MAX_BACKUPS {
        for old in &files[..files.len() - MAX_BACKUPS] {
            let _ = fs::remove_file(old.path());
        }
    }
    Ok(target)
}

fn auto_backup(state: &AppState) -> Result<(), String> {
    let dir = data_dir(state);
    if !dir.join(DATA_FILE).exists() {
        return Ok(());
    }
    let mut last = state.last_backup.lock().unwrap();
    let due = match *last {
        None => true,
        Some(t) => t.elapsed().unwrap_or(BACKUP_EVERY) >= BACKUP_EVERY,
    };
    if due {
        write_backup(&dir, "")?;
        *last = Some(SystemTime::now());
    }
    Ok(())
}

fn info(app: &AppHandle, state: &AppState, migrated_from: Option<String>) -> Result<DataInfo, String> {
    let dir = data_dir(state);
    ensure_dirs(&dir)?;
    let path = dir.join(DATA_FILE);
    let content = if path.exists() {
        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        *state.last_written.lock().unwrap() = text.clone();
        Some(text)
    } else {
        None
    };
    Ok(DataInfo {
        path: path.to_string_lossy().into(),
        folder: dir.to_string_lossy().into(),
        content,
        platform: platform(),
        is_default_folder: read_config(app).data_dir.is_none(),
        migrated_from,
    })
}

#[tauri::command]
fn load_data(app: AppHandle, state: State<AppState>) -> Result<DataInfo, String> {
    let dir = data_dir(&state);
    let migrated = migrate_old(&dir);
    info(&app, &state, migrated)
}

#[tauri::command]
fn save_data(content: String, state: State<AppState>) -> Result<(), String> {
    let dir = data_dir(&state);
    ensure_dirs(&dir)?;
    // Refuse to write something that isn't valid JSON, so a bug can never corrupt the file.
    serde_json::from_str::<serde_json::Value>(&content).map_err(|e| format!("Invalid JSON: {e}"))?;
    auto_backup(&state)?;
    let path = dir.join(DATA_FILE);
    let tmp = dir.join(format!("{DATA_FILE}.tmp"));
    fs::write(&tmp, &content).map_err(|e| e.to_string())?;
    *state.last_written.lock().unwrap() = content;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn backup_now(state: State<AppState>) -> Result<String, String> {
    let p = write_backup(&data_dir(&state), "_manual")?;
    Ok(p.to_string_lossy().into())
}

fn open_path(p: &Path) -> Result<(), String> {
    let cmd = if cfg!(target_os = "windows") {
        "explorer"
    } else if cfg!(target_os = "macos") {
        "open"
    } else {
        "xdg-open"
    };
    std::process::Command::new(cmd).arg(p).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn reveal_data_folder(state: State<AppState>) -> Result<(), String> {
    open_path(&data_dir(&state))
}

/// Lets the user pick a new folder for the data (e.g. OneDrive or Dropbox).
/// `mode`: "move" copies the current data there (unless a file already exists,
/// which is then used instead); "use" just switches to that folder.
/// Returns fresh DataInfo, or None if the user cancelled.
#[tauri::command]
async fn choose_data_folder(app: AppHandle, state: State<'_, AppState>) -> Result<Option<DataInfo>, String> {
    let Some(picked) = app.dialog().file().set_title("Choose a folder for your Aelwyd data").blocking_pick_folder() else {
        return Ok(None);
    };
    let new_dir = picked.into_path().map_err(|e| e.to_string())?;
    switch_folder(&app, &state, new_dir, true).map(Some)
}

#[tauri::command]
fn reset_data_folder(app: AppHandle, state: State<AppState>) -> Result<DataInfo, String> {
    switch_folder(&app, &state, default_dir()?, false)
}

fn switch_folder(app: &AppHandle, state: &AppState, new_dir: PathBuf, remember: bool) -> Result<DataInfo, String> {
    let old_dir = data_dir(state);
    ensure_dirs(&new_dir)?;
    let old_file = old_dir.join(DATA_FILE);
    let new_file = new_dir.join(DATA_FILE);
    if !new_file.exists() && old_file.exists() {
        fs::copy(&old_file, &new_file).map_err(|e| e.to_string())?;
    }
    *state.data_dir.lock().unwrap() = new_dir.clone();
    let default = default_dir()?;
    write_config(
        app,
        &Config {
            data_dir: if remember && new_dir != default { Some(new_dir.to_string_lossy().into()) } else { None },
        },
    )?;
    restart_watcher(app, state);
    info(app, state, None)
}

/// Saves an export (calendar, spreadsheet, notes, backup) via a native "Save as" dialog.
/// Returns the saved path, or None if cancelled.
#[tauri::command]
async fn save_file(app: AppHandle, name: String, content: String, ext: String) -> Result<Option<String>, String> {
    let mut dlg = app.dialog().file().set_file_name(&name).set_title("Save export");
    if !ext.is_empty() {
        dlg = dlg.add_filter(ext.to_uppercase(), &[ext.as_str()]);
    }
    if let Ok(docs) = documents() {
        dlg = dlg.set_directory(docs);
    }
    let Some(path) = dlg.blocking_save_file() else { return Ok(None) };
    let path = path.into_path().map_err(|e| e.to_string())?;
    fs::write(&path, content).map_err(|e| e.to_string())?;
    Ok(Some(path.to_string_lossy().into()))
}

#[tauri::command]
fn open_file(path: String) -> Result<(), String> {
    open_path(Path::new(&path))
}

/// Opens the system print dialog (which also offers "Save as PDF" / "Microsoft Print to PDF").
#[tauri::command]
fn print_page(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(|e| e.to_string())
}

/// Hands a note to Apple Notes (one-way) using AppleScript. macOS only.
#[tauri::command]
fn send_to_apple_notes(title: String, body: String) -> Result<(), String> {
    if !cfg!(target_os = "macos") {
        return Err("Apple Notes is only available on a Mac".into());
    }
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
    let out = std::process::Command::new("osascript").arg("-e").arg(script).output().map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).into())
    }
}

fn restart_watcher(app: &AppHandle, state: &AppState) {
    let dir = data_dir(state);
    let handle = app.clone();
    let watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(event) = res else { return };
        if !event.paths.iter().any(|p| p.file_name().map_or(false, |n| n == DATA_FILE)) {
            return;
        }
        let state = handle.state::<AppState>();
        let path = data_dir(&state).join(DATA_FILE);
        // Give the other writer a moment to finish.
        std::thread::sleep(Duration::from_millis(150));
        let Ok(text) = fs::read_to_string(&path) else { return };
        let mut last = state.last_written.lock().unwrap();
        if *last == text {
            return; // our own save
        }
        if serde_json::from_str::<serde_json::Value>(&text).is_err() {
            return; // half-written or broken edit; wait for the next change
        }
        *last = text.clone();
        let _ = handle.emit("data-changed", text);
    });
    match watcher {
        Ok(mut w) => {
            if let Err(e) = w.watch(&dir, RecursiveMode::NonRecursive) {
                eprintln!("File watcher unavailable: {e}");
            }
            *state.watcher.lock().unwrap() = Some(w);
        }
        Err(e) => eprintln!("File watcher unavailable: {e}"),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = initial_dir(app.handle()).map_err(|e| e.to_string())?;
            ensure_dirs(&dir).map_err(|e| e.to_string())?;
            app.manage(AppState {
                data_dir: Mutex::new(dir),
                last_written: Mutex::new(String::new()),
                last_backup: Mutex::new(None),
                watcher: Mutex::new(None),
            });
            restart_watcher(app.handle(), &app.state::<AppState>());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_data,
            save_data,
            backup_now,
            reveal_data_folder,
            choose_data_folder,
            reset_data_folder,
            save_file,
            open_file,
            print_page,
            send_to_apple_notes
        ])
        .run(tauri::generate_context!())
        .expect("error while running The Aelwyd Logs");
}
