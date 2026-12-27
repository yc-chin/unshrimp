mod models;
mod popup;
mod presets;

use chrono::{Datelike, Duration, Local};
use models::{
    ActivePreset, ActivityLog, DayRecord, DaySummary, Difficulty, Exercise, PersistedState,
    RuntimeSnapshot, Settings, TimerMode,
};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration as StdDuration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent, Wry};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const TRAY_ID: &str = "unshrimp-tray";

struct AppCore {
    persisted: PersistedState,
    mode: TimerMode,
    seconds_remaining: u32,
    break_elapsed_seconds: u32,
    roast_seed: u32,
    idle_seconds: u64,
    idle_reset_triggered: bool,
    storage_path: PathBuf,
}

struct SharedState(Mutex<AppCore>);

struct TrayHandles {
    status_item: MenuItem<Wry>,
    pause_item: MenuItem<Wry>,
    snooze_item: MenuItem<Wry>,
}

fn today_key() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

fn read_system_idle_seconds() -> u64 {
    user_idle2::UserIdle::get_time()
        .map(|idle| idle.as_seconds())
        .unwrap_or(0)
}

fn format_mmss(total_sec: u32) -> String {
    let m = total_sec / 60;
    let s = total_sec % 60;
    format!("{:02}:{:02}", m, s)
}

#[cfg(target_os = "macos")]
fn format_short_duration(total_sec: u32) -> String {
    if total_sec >= 60 {
        let mins = (total_sec + 59) / 60;
        format!("{}m", mins)
    } else {
        format!("{}s", total_sec)
    }
}

fn load_persisted(path: &Path) -> PersistedState {
    if let Ok(raw) = fs::read_to_string(path) {
        if let Ok(parsed) = serde_json::from_str::<PersistedState>(&raw) {
            if !parsed.exercises.is_empty() {
                return parsed;
            }
        }
    }

    let settings = Settings::default();
    let active_preset = ActivePreset::default();
    let exercises = presets::build_pack_exercises(&active_preset.pack_id, &active_preset.difficulty);
    let mut history = HashMap::new();
    let today = today_key();
    history.insert(
        today.clone(),
        DayRecord {
            date: today,
            ..Default::default()
        },
    );

    PersistedState {
        settings,
        active_preset,
        exercises,
        history,
    }
}

fn save_persisted(path: &Path, data: &PersistedState) {
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(data) {
        let tmp = path.with_extension("json.tmp");
        if fs::write(&tmp, &json).is_ok() {
            let _ = fs::rename(&tmp, path);
        } else {
            let _ = fs::write(path, json);
        }
    }
}

fn exercise_done_for_day(record: &DayRecord, exercise_id: &str) -> u32 {
    record
        .logs
        .iter()
        .filter(|l| l.exercise_id == exercise_id)
        .map(|l| l.amount)
        .sum()
}

fn compute_overall_pct(exercises: &[Exercise], record: &DayRecord) -> u32 {
    if exercises.is_empty() {
        return 0;
    }
    let sum_ratio: f64 = exercises
        .iter()
        .map(|ex| {
            let done = exercise_done_for_day(record, &ex.id) as f64;
            let goal = ex.daily_goal.max(1) as f64;
            (done / goal).min(1.0)
        })
        .sum();
    ((sum_ratio / exercises.len() as f64) * 100.0).round() as u32
}

fn pick_suggested_exercise(exercises: &[Exercise], record: &DayRecord) -> Option<String> {
    exercises
        .iter()
        .min_by(|a, b| {
            let ra = exercise_done_for_day(record, &a.id) as f64 / a.daily_goal.max(1) as f64;
            let rb = exercise_done_for_day(record, &b.id) as f64 / b.daily_goal.max(1) as f64;
            ra.partial_cmp(&rb).unwrap_or(std::cmp::Ordering::Equal)
        })
        .map(|ex| ex.id.clone())
}

impl AppCore {
    fn ensure_today_and_rotation(&mut self) -> bool {
        let today = today_key();
        let mut changed = false;

        if !self.persisted.history.contains_key(&today) {
            self.persisted.history.insert(
                today.clone(),
                DayRecord {
                    date: today.clone(),
                    ..Default::default()
                },
            );
            changed = true;
        }

        if self.persisted.settings.weekly_rotation
            && self.persisted.active_preset.last_rotation_date.as_deref() != Some(today.as_str())
        {
            let pack_id = presets::weekday_pack_id(Local::now().weekday());
            self.persisted.exercises =
                presets::build_pack_exercises(pack_id, &self.persisted.active_preset.difficulty);
            self.persisted.active_preset.pack_id = pack_id.to_string();
            self.persisted.active_preset.customized = false;
            self.persisted.active_preset.last_rotation_date = Some(today);
            changed = true;
        }

        if changed {
            save_persisted(&self.storage_path, &self.persisted);
        }
        changed
    }

    fn snapshot(&mut self, app: &AppHandle) -> RuntimeSnapshot {
        self.ensure_today_and_rotation();
        let today_str = today_key();
        let today_rec = self
            .persisted
            .history
            .get(&today_str)
            .cloned()
            .unwrap_or_else(|| DayRecord {
                date: today_str.clone(),
                ..Default::default()
            });

        let overall_pct = compute_overall_pct(&self.persisted.exercises, &today_rec);
        let suggested_exercise_id = pick_suggested_exercise(&self.persisted.exercises, &today_rec);

        // Last 7 days summary
        let now_date = Local::now().date_naive();
        let mut recent_days = Vec::with_capacity(7);
        for offset in (0..7).rev() {
            let d = now_date - Duration::days(offset);
            let key = d.format("%Y-%m-%d").to_string();
            let label = d.format("%a").to_string();
            let rec = self.persisted.history.get(&key);
            let (breaks_taken, total_entries, goal_pct) = match rec {
                Some(r) => (
                    r.breaks_taken,
                    r.logs.len(),
                    compute_overall_pct(&self.persisted.exercises, r),
                ),
                None => (0, 0, 0),
            };
            recent_days.push(DaySummary {
                date: key,
                label,
                breaks_taken,
                total_entries,
                goal_pct,
                is_today: offset == 0,
            });
        }

        // Current consecutive streak (days with at least 1 logged exercise or break)
        let mut streak_days: u32 = 0;
        let mut cursor = now_date;
        let today_active = !today_rec.logs.is_empty() || today_rec.breaks_taken > 0;
        if !today_active {
            cursor -= Duration::days(1);
        }
        for _ in 0..365 {
            let key = cursor.format("%Y-%m-%d").to_string();
            let active = self
                .persisted
                .history
                .get(&key)
                .map(|r| !r.logs.is_empty() || r.breaks_taken > 0)
                .unwrap_or(false);
            if active {
                streak_days += 1;
                cursor -= Duration::days(1);
            } else {
                break;
            }
        }

        let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);

        RuntimeSnapshot {
            settings: self.persisted.settings.clone(),
            active_preset: self.persisted.active_preset.clone(),
            exercises: self.persisted.exercises.clone(),
            today: today_rec,
            recent_days,
            streak_days,
            overall_pct,
            mode: self.mode.clone(),
            seconds_remaining: self.seconds_remaining,
            break_elapsed_seconds: self.break_elapsed_seconds,
            suggested_exercise_id,
            roast_seed: self.roast_seed,
            autostart_enabled,
            idle_seconds: self.idle_seconds,
        }
    }
}

fn update_tray_ui(app: &AppHandle, snap: &RuntimeSnapshot) {
    let status_text = match snap.mode {
        TimerMode::Working => format!(
            "Next unshrimp: {} · {}% today",
            format_mmss(snap.seconds_remaining),
            snap.overall_pct
        ),
        TimerMode::Snoozed => format!(
            "Snoozed: {} · {}% today",
            format_mmss(snap.seconds_remaining),
            snap.overall_pct
        ),
        TimerMode::Paused => format!("Paused · {}% today", snap.overall_pct),
        TimerMode::Reminding => "Break time! Check corner popup".to_string(),
        TimerMode::Breaking => format!(
            "On break ({}) · {}% today",
            format_mmss(snap.break_elapsed_seconds),
            snap.overall_pct
        ),
    };

    if let Some(handles) = app.try_state::<TrayHandles>() {
        let _ = handles.status_item.set_text(&status_text);
        let pause_label = if snap.mode == TimerMode::Paused {
            "Resume Timer"
        } else {
            "Pause Timer"
        };
        let _ = handles.pause_item.set_text(pause_label);
        let _ = handles
            .snooze_item
            .set_text(format!("Snooze {}m", snap.settings.snooze_min));
    }

    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let tooltip = format!("Unshrimp — {}", status_text);
        let _ = tray.set_tooltip(Some(&tooltip));

        #[cfg(target_os = "macos")]
        {
            let short = match snap.mode {
                TimerMode::Working => format!(
                    "{} · {}%",
                    format_short_duration(snap.seconds_remaining),
                    snap.overall_pct
                ),
                TimerMode::Snoozed => format!("zz {}", format_short_duration(snap.seconds_remaining)),
                TimerMode::Paused => "Paused".to_string(),
                TimerMode::Reminding => "Move!".to_string(),
                TimerMode::Breaking => format!("Break {}", format_mmss(snap.break_elapsed_seconds)),
            };
            let _ = tray.set_title(Some(&short));
        }
    }
}

fn broadcast_state(app: &AppHandle, snap: &RuntimeSnapshot) {
    update_tray_ui(app, snap);
    let _ = app.emit("state-changed", snap);
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn trigger_reminder_internal(app: &AppHandle) -> RuntimeSnapshot {
    let (snap, corner, play_sound) = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.mode = TimerMode::Reminding;
        core.roast_seed = core.roast_seed.wrapping_add(1);
        let corner = core.persisted.settings.popup_corner.clone();
        let play_sound = core.persisted.settings.sound_enabled;
        let snap = core.snapshot(app);
        (snap, corner, play_sound)
    };
    popup::show_reminder_popup(app, &corner);
    broadcast_state(app, &snap);
    if play_sound {
        let _ = app.emit("play-chime", "reminder");
    }
    snap
}

fn start_break_internal(app: &AppHandle) -> RuntimeSnapshot {
    let (snap, corner) = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.mode = TimerMode::Breaking;
        core.break_elapsed_seconds = 0;
        let corner = core.persisted.settings.popup_corner.clone();
        let snap = core.snapshot(app);
        (snap, corner)
    };
    popup::show_break_popup(app, &corner);
    broadcast_state(app, &snap);
    snap
}

fn snooze_internal(app: &AppHandle, custom_minutes: Option<u32>) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.ensure_today_and_rotation();
        let mins = custom_minutes
            .unwrap_or(core.persisted.settings.snooze_min)
            .clamp(1, 120);
        let today = today_key();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.snoozed += 1;
        }
        core.mode = TimerMode::Snoozed;
        core.seconds_remaining = mins * 60;
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(app)
    };
    popup::hide_popup(app);
    broadcast_state(app, &snap);
    snap
}

fn skip_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.ensure_today_and_rotation();
        let today = today_key();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.skipped += 1;
        }
        core.mode = TimerMode::Working;
        core.seconds_remaining = core.persisted.settings.work_interval_min.max(1) * 60;
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(app)
    };
    popup::hide_popup(app);
    broadcast_state(app, &snap);
    snap
}

fn finish_break_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.ensure_today_and_rotation();
        let today = today_key();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.breaks_taken += 1;
        }
        core.mode = TimerMode::Working;
        core.break_elapsed_seconds = 0;
        core.seconds_remaining = core.persisted.settings.work_interval_min.max(1) * 60;
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(app)
    };
    popup::hide_popup(app);
    broadcast_state(app, &snap);
    snap
}

fn toggle_pause_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        match core.mode {
            TimerMode::Paused => core.mode = TimerMode::Working,
            TimerMode::Working | TimerMode::Snoozed => core.mode = TimerMode::Paused,
            _ => {}
        }
        core.snapshot(app)
    };
    broadcast_state(app, &snap);
    snap
}

fn reset_timer_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.mode = TimerMode::Working;
        core.break_elapsed_seconds = 0;
        core.seconds_remaining = core.persisted.settings.work_interval_min.max(1) * 60;
        core.snapshot(app)
    };
    popup::hide_popup(app);
    broadcast_state(app, &snap);
    snap
}

// ===========================================================
// TAURI COMMANDS
// ===========================================================

#[tauri::command]
fn get_state(app: AppHandle, state: State<'_, SharedState>) -> RuntimeSnapshot {
    let mut core = state.0.lock().unwrap();
    core.snapshot(&app)
}

#[tauri::command]
fn trigger_reminder(app: AppHandle) -> RuntimeSnapshot {
    trigger_reminder_internal(&app)
}

#[tauri::command]
fn start_break(app: AppHandle) -> RuntimeSnapshot {
    start_break_internal(&app)
}

#[tauri::command]
fn accept_break(app: AppHandle) -> RuntimeSnapshot {
    start_break_internal(&app)
}

#[tauri::command]
fn snooze_break(app: AppHandle, minutes: Option<u32>) -> RuntimeSnapshot {
    snooze_internal(&app, minutes)
}

#[tauri::command]
fn skip_break(app: AppHandle) -> RuntimeSnapshot {
    skip_internal(&app)
}

#[tauri::command]
fn finish_break(app: AppHandle) -> RuntimeSnapshot {
    finish_break_internal(&app)
}

#[tauri::command]
fn toggle_pause(app: AppHandle) -> RuntimeSnapshot {
    toggle_pause_internal(&app)
}

#[tauri::command]
fn reset_timer(app: AppHandle) -> RuntimeSnapshot {
    reset_timer_internal(&app)
}

#[tauri::command]
fn log_activity(
    app: AppHandle,
    state: State<'_, SharedState>,
    exercise_id: String,
    amount: u32,
) -> Result<RuntimeSnapshot, String> {
    let snap = {
        let mut core = state.0.lock().unwrap();
        core.ensure_today_and_rotation();
        let ex = core
            .persisted
            .exercises
            .iter()
            .find(|e| e.id == exercise_id)
            .cloned()
            .ok_or_else(|| "Activity not found".to_string())?;

        let now = Local::now();
        let entry = ActivityLog {
            id: format!("{}-{}", now.timestamp_millis(), core.roast_seed),
            exercise_id: ex.id,
            exercise_name: ex.name,
            unit: ex.unit,
            amount: amount.max(1),
            time: now.format("%I:%M %p").to_string(),
            timestamp: now.timestamp_millis(),
        };

        let today = today_key();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.logs.insert(0, entry);
        }
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    Ok(snap)
}

#[tauri::command]
fn delete_log(
    app: AppHandle,
    state: State<'_, SharedState>,
    log_id: String,
) -> RuntimeSnapshot {
    let snap = {
        let mut core = state.0.lock().unwrap();
        let today = today_key();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.logs.retain(|l| l.id != log_id);
        }
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn clear_today_logs(app: AppHandle, state: State<'_, SharedState>) -> RuntimeSnapshot {
    let snap = {
        let mut core = state.0.lock().unwrap();
        let today = today_key();
        core.persisted.history.insert(
            today.clone(),
            DayRecord {
                date: today,
                ..Default::default()
            },
        );
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn update_settings(
    app: AppHandle,
    state: State<'_, SharedState>,
    settings: Settings,
) -> RuntimeSnapshot {
    let (snap, corner, popup_visible) = {
        let mut core = state.0.lock().unwrap();
        let prev_interval = core.persisted.settings.work_interval_min;
        let prev_rotation = core.persisted.settings.weekly_rotation;

        let mut next = settings;
        next.work_interval_min = next.work_interval_min.clamp(1, 180);
        next.snooze_min = next.snooze_min.clamp(1, 120);
        next.idle_threshold_min = next.idle_threshold_min.clamp(1, 60);
        next.autostart_initialized = core.persisted.settings.autostart_initialized;

        if next.work_interval_min != prev_interval && core.mode == TimerMode::Working {
            if core.seconds_remaining == prev_interval * 60 {
                core.seconds_remaining = next.work_interval_min * 60;
            } else {
                core.seconds_remaining = core
                    .seconds_remaining
                    .min(next.work_interval_min * 60);
            }
        }

        core.persisted.settings = next.clone();

        if next.weekly_rotation && !prev_rotation {
            // Immediately apply today's rotation pack
            core.persisted.active_preset.last_rotation_date = None;
            core.ensure_today_and_rotation();
        }

        save_persisted(&core.storage_path, &core.persisted);
        let popup_visible = matches!(core.mode, TimerMode::Reminding | TimerMode::Breaking);
        let snap = core.snapshot(&app);
        (snap, next.popup_corner, popup_visible)
    };

    if popup_visible {
        let h = if snap.mode == TimerMode::Breaking {
            popup::POPUP_BREAK_DEFAULT_HEIGHT
        } else {
            popup::POPUP_REMINDER_HEIGHT
        };
        popup::position_and_size_popup(&app, &corner, h);
    }

    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn save_exercises(
    app: AppHandle,
    state: State<'_, SharedState>,
    exercises: Vec<Exercise>,
    active_preset: Option<ActivePreset>,
) -> Result<RuntimeSnapshot, String> {
    if exercises.is_empty() {
        return Err("Keep at least one activity configured".to_string());
    }
    let snap = {
        let mut core = state.0.lock().unwrap();
        core.persisted.exercises = exercises;
        if let Some(preset) = active_preset {
            core.persisted.active_preset = preset;
        } else {
            core.persisted.active_preset.customized = true;
        }
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    Ok(snap)
}

#[tauri::command]
fn apply_preset(
    app: AppHandle,
    state: State<'_, SharedState>,
    pack_id: String,
    difficulty: Difficulty,
    merge: bool,
) -> RuntimeSnapshot {
    let snap = {
        let mut core = state.0.lock().unwrap();
        let pack_exercises = presets::build_pack_exercises(&pack_id, &difficulty);
        if merge {
            for ex in pack_exercises {
                if !core.persisted.exercises.iter().any(|e| e.id == ex.id) {
                    core.persisted.exercises.push(ex);
                }
            }
            core.persisted.active_preset.customized = true;
        } else {
            core.persisted.exercises = pack_exercises;
            core.persisted.active_preset = ActivePreset {
                pack_id,
                difficulty,
                customized: false,
                last_rotation_date: Some(today_key()),
            };
        }
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn resize_popup(app: AppHandle, state: State<'_, SharedState>, height: f64) {
    let corner = {
        let core = state.0.lock().unwrap();
        core.persisted.settings.popup_corner.clone()
    };
    popup::position_and_size_popup(&app, &corner, height);
}

#[tauri::command]
fn open_dashboard(app: AppHandle) {
    show_main_window(&app);
}

#[tauri::command]
fn set_autostart(
    app: AppHandle,
    state: State<'_, SharedState>,
    enabled: bool,
) -> Result<RuntimeSnapshot, String> {
    let manager = app.autolaunch();
    if enabled {
        manager.enable().map_err(|e| e.to_string())?;
    } else {
        manager.disable().map_err(|e| e.to_string())?;
    }
    let snap = {
        let mut core = state.0.lock().unwrap();
        core.persisted.settings.autostart_initialized = true;
        save_persisted(&core.storage_path, &core.persisted);
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    Ok(snap)
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

// ===========================================================
// APP BOOTSTRAP & BACKGROUND TIMER THREAD
// ===========================================================

fn spawn_background_ticker(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(StdDuration::from_secs(1));

        let idle_secs = read_system_idle_seconds();
        let mut should_show_reminder = false;
        let mut reminder_corner = None;
        let mut should_chime = false;
        let mut snapshot_opt: Option<RuntimeSnapshot> = None;

        {
            let state = app.state::<SharedState>();
            let mut core = state.0.lock().unwrap();
            let rotated = core.ensure_today_and_rotation();
            core.idle_seconds = idle_secs;

            // Idle auto-reset: if user stepped away >= threshold while working, reset cleanly
            if core.persisted.settings.idle_reset_enabled && core.mode == TimerMode::Working {
                let threshold = (core.persisted.settings.idle_threshold_min.max(1) as u64) * 60;
                if idle_secs >= threshold {
                    if !core.idle_reset_triggered {
                        core.seconds_remaining =
                            core.persisted.settings.work_interval_min.max(1) * 60;
                        core.idle_reset_triggered = true;
                    }
                    if rotated {
                        snapshot_opt = Some(core.snapshot(&app));
                    }
                    // Skip decrementing while user is away from keyboard
                    if let Some(snap) = snapshot_opt.take() {
                        drop(core);
                        broadcast_state(&app, &snap);
                    }
                    continue;
                } else {
                    core.idle_reset_triggered = false;
                }
            }

            match core.mode {
                TimerMode::Working | TimerMode::Snoozed => {
                    if core.seconds_remaining > 1 {
                        core.seconds_remaining -= 1;
                        snapshot_opt = Some(core.snapshot(&app));
                    } else {
                        core.seconds_remaining = 0;
                        core.mode = TimerMode::Reminding;
                        core.roast_seed = core.roast_seed.wrapping_add(1);
                        should_show_reminder = true;
                        reminder_corner = Some(core.persisted.settings.popup_corner.clone());
                        should_chime = core.persisted.settings.sound_enabled;
                        snapshot_opt = Some(core.snapshot(&app));
                    }
                }
                TimerMode::Breaking => {
                    core.break_elapsed_seconds += 1;
                    snapshot_opt = Some(core.snapshot(&app));
                }
                _ => {
                    if rotated {
                        snapshot_opt = Some(core.snapshot(&app));
                    }
                }
            }
        }

        if let Some(corner) = reminder_corner {
            if should_show_reminder {
                popup::show_reminder_popup(&app, &corner);
            }
        }
        if let Some(snap) = snapshot_opt {
            broadcast_state(&app, &snap);
        }
        if should_show_reminder && should_chime {
            let _ = app.emit("play-chime", "reminder");
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();

            // Resolve persistent state path in OS app-data directory
            let storage_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            let storage_path = storage_dir.join("unshrimp-state.json");
            #[allow(unused_mut)]
            let mut persisted = load_persisted(&storage_path);

            // Auto-enable launch-at-login once on first release install
            #[cfg(not(debug_assertions))]
            if !persisted.settings.autostart_initialized {
                let _ = app.autolaunch().enable();
                persisted.settings.autostart_initialized = true;
                save_persisted(&storage_path, &persisted);
            }

            let initial_secs = persisted.settings.work_interval_min.max(1) * 60;
            let mut core = AppCore {
                persisted,
                mode: TimerMode::Working,
                seconds_remaining: initial_secs,
                break_elapsed_seconds: 0,
                roast_seed: 0,
                idle_seconds: 0,
                idle_reset_triggered: false,
                storage_path,
            };
            let initial_snap = core.snapshot(&handle);

            app.manage(SharedState(Mutex::new(core)));

            // Build native system tray / menu bar menu
            let status_item = MenuItem::with_id(
                app,
                "status",
                "Next unshrimp: 45:00",
                false,
                None::<&str>,
            )?;
            let take_break_item =
                MenuItem::with_id(app, "take-break", "Take Break Now", true, None::<&str>)?;
            let snooze_item = MenuItem::with_id(
                app,
                "snooze",
                format!("Snooze {}m", initial_snap.settings.snooze_min),
                true,
                None::<&str>,
            )?;
            let pause_item =
                MenuItem::with_id(app, "toggle-pause", "Pause Timer", true, None::<&str>)?;
            let reset_item =
                MenuItem::with_id(app, "reset-timer", "Reset Work Timer", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let open_item =
                MenuItem::with_id(app, "open-dashboard", "Open Dashboard", true, None::<&str>)?;
            let test_popup_item = MenuItem::with_id(
                app,
                "test-popup",
                "Test Corner Popup",
                true,
                None::<&str>,
            )?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit Unshrimp", true, None::<&str>)?;

            let tray_menu = Menu::with_items(
                app,
                &[
                    &status_item,
                    &sep1,
                    &take_break_item,
                    &snooze_item,
                    &pause_item,
                    &reset_item,
                    &sep2,
                    &open_item,
                    &test_popup_item,
                    &quit_item,
                ],
            )?;

            app.manage(TrayHandles {
                status_item,
                pause_item,
                snooze_item,
            });

            let mut tray_builder = TrayIconBuilder::with_id(TRAY_ID)
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .tooltip("Unshrimp — Degremlinize Your Spine")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "take-break" => {
                        let _ = start_break_internal(app);
                    }
                    "snooze" => {
                        let _ = snooze_internal(app, None);
                    }
                    "toggle-pause" => {
                        let _ = toggle_pause_internal(app);
                    }
                    "reset-timer" => {
                        let _ = reset_timer_internal(app);
                    }
                    "open-dashboard" => {
                        show_main_window(app);
                    }
                    "test-popup" => {
                        let _ = trigger_reminder_internal(app);
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            if win.is_visible().unwrap_or(false) {
                                let _ = win.hide();
                            } else {
                                show_main_window(app);
                            }
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _tray = tray_builder.build(app)?;
            update_tray_ui(&handle, &initial_snap);

            // Close dashboard to system tray instead of exiting
            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });

                // Show dashboard unless launched with --minimized (from OS autostart)
                let launched_minimized = std::env::args().any(|a| a == "--minimized");
                if !launched_minimized {
                    let _ = main_win.show();
                    let _ = main_win.set_focus();
                }
            }

            // Start accurate background 1-second timer thread
            spawn_background_ticker(handle);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_state,
            trigger_reminder,
            start_break,
            accept_break,
            snooze_break,
            skip_break,
            finish_break,
            toggle_pause,
            reset_timer,
            log_activity,
            delete_log,
            clear_today_logs,
            update_settings,
            save_exercises,
            apply_preset,
            resize_popup,
            open_dashboard,
            set_autostart,
            quit_app
        ])
        .build(tauri::generate_context!())
        .expect("error while building Unshrimp");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen {
            has_visible_windows,
            ..
        } = event
        {
            if !has_visible_windows {
                show_main_window(app_handle);
            }
        }
        #[cfg(not(target_os = "macos"))]
        let _ = (app_handle, event);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Unit;

    #[test]
    fn preset_packs_scale_across_difficulties() {
        let light = presets::build_pack_exercises("balanced", &Difficulty::Light);
        let medium = presets::build_pack_exercises("balanced", &Difficulty::Medium);
        let hard = presets::build_pack_exercises("balanced", &Difficulty::Hard);

        assert_eq!(light.len(), 4);
        assert_eq!(medium.len(), 4);
        assert_eq!(hard.len(), 4);

        assert!(light[0].daily_goal < medium[0].daily_goal);
        assert!(medium[0].daily_goal < hard[0].daily_goal);
        assert!(medium.iter().all(|e| e.video_url.starts_with("https://www.youtube.com/watch?v=")));
    }

    #[test]
    fn progress_and_suggestion_pick_least_completed_activity() {
        let exercises = presets::build_pack_exercises("balanced", &Difficulty::Medium);
        let mut day = DayRecord {
            date: "2026-12-27".to_string(),
            ..Default::default()
        };
        assert_eq!(compute_overall_pct(&exercises, &day), 0);

        // Complete 100% of push-ups (50/50)
        day.logs.push(ActivityLog {
            id: "1".to_string(),
            exercise_id: "pushups".to_string(),
            exercise_name: "Push-ups".to_string(),
            unit: Unit::Reps,
            amount: 50,
            time: "10:00 AM".to_string(),
            timestamp: 1,
        });
        assert_eq!(compute_overall_pct(&exercises, &day), 25);
        let next = pick_suggested_exercise(&exercises, &day);
        assert_ne!(next.as_deref(), Some("pushups"));
    }
}

