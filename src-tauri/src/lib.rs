mod models;
mod popup;
mod presets;

use chrono::{Datelike, Duration, Local, NaiveDate};
use models::{
    ActivePreset, ActivityLog, DayRecord, DaySummary, DayWorkoutConfig, Difficulty, Exercise,
    PersistedState, PersistedTimer, RuntimeSnapshot, Settings, TimerMode,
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
use tauri_plugin_opener::OpenerExt;

const TRAY_ID: &str = "unshrimp-tray";
const TIMER_PERSIST_INTERVAL_SECS: u32 = 5;

struct AppCore {
    persisted: PersistedState,
    mode: TimerMode,
    seconds_remaining: u32,
    break_elapsed_seconds: u32,
    roast_seed: u32,
    idle_seconds: u64,
    idle_reset_triggered: bool,
    ticks_since_persist: u32,
    storage_path: PathBuf,
}

struct SharedState(Mutex<AppCore>);

struct TrayHandles {
    status_item: MenuItem<Wry>,
    take_break_item: MenuItem<Wry>,
    snooze_item: MenuItem<Wry>,
    pause_item: MenuItem<Wry>,
    reset_item: MenuItem<Wry>,
    open_item: MenuItem<Wry>,
    pill_item: MenuItem<Wry>,
    test_popup_item: MenuItem<Wry>,
    quit_item: MenuItem<Wry>,
}

fn today_key() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

fn now_epoch_secs() -> i64 {
    Local::now().timestamp()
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

fn build_persisted_timer(
    mode: &TimerMode,
    seconds_remaining: u32,
    today: &str,
    now_secs: i64,
) -> PersistedTimer {
    let target_epoch_secs = match mode {
        TimerMode::Working | TimerMode::Snoozed => Some(now_secs + seconds_remaining as i64),
        _ => None,
    };
    PersistedTimer {
        mode: mode.clone(),
        seconds_remaining,
        target_epoch_secs,
        saved_date: today.to_string(),
        saved_at_epoch_secs: now_secs,
    }
}

/// Restores timer state across app restarts while avoiding ambush popups after overnight/long absences.
fn restore_timer(
    saved: Option<&PersistedTimer>,
    work_interval_min: u32,
    today: &str,
    now_secs: i64,
) -> (TimerMode, u32) {
    let fresh_secs = work_interval_min.max(1) * 60;
    let Some(t) = saved else {
        return (TimerMode::Working, fresh_secs);
    };

    // New calendar day: start fresh
    if t.saved_date != today {
        return (TimerMode::Working, fresh_secs);
    }

    let elapsed = (now_secs - t.saved_at_epoch_secs).max(0) as u64;
    // Closed for an entire work interval or longer: treat as a real break & start fresh
    if elapsed >= fresh_secs as u64 {
        return (TimerMode::Working, fresh_secs);
    }

    match t.mode {
        TimerMode::Paused => (TimerMode::Paused, t.seconds_remaining.max(1)),
        TimerMode::Working | TimerMode::Snoozed => {
            let remaining = match t.target_epoch_secs {
                Some(target) => target - now_secs,
                None => t.seconds_remaining as i64 - elapsed as i64,
            };
            if remaining > 0 {
                (t.mode.clone(), remaining as u32)
            } else {
                // Expired while briefly closed: give a 5-second grace period before popping up
                (t.mode.clone(), 5)
            }
        }
        TimerMode::Reminding => (TimerMode::Working, 5),
        TimerMode::Breaking => (TimerMode::Working, fresh_secs),
    }
}

fn ensure_weekly_schedule_populated(state: &mut PersistedState) -> bool {
    let mut changed = false;
    let template_id = state
        .active_rotation_id
        .as_deref()
        .unwrap_or("strength_recovery");
    let defaults = presets::build_rotation_schedule(template_id, &state.active_preset.difficulty);
    for day in presets::WEEKDAYS {
        if !state.weekly_schedule.contains_key(day) {
            if let Some(cfg) = defaults.get(day) {
                state.weekly_schedule.insert(day.to_string(), cfg.clone());
                changed = true;
            }
        }
    }
    if state.active_rotation_id.is_none() && changed {
        state.active_rotation_id = Some(template_id.to_string());
    }
    changed
}

fn load_persisted(path: &Path) -> PersistedState {
    if let Ok(raw) = fs::read_to_string(path) {
        if let Ok(mut parsed) = serde_json::from_str::<PersistedState>(&raw) {
            if !parsed.exercises.is_empty() {
                ensure_weekly_schedule_populated(&mut parsed);
                return parsed;
            }
        }
    }

    let settings = Settings::default();
    let active_preset = ActivePreset::default();
    let exercises = presets::build_pack_exercises(&active_preset.pack_id, &active_preset.difficulty);
    let weekly_schedule =
        presets::build_rotation_schedule("strength_recovery", &active_preset.difficulty);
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
        timer: None,
        weekly_schedule,
        active_rotation_id: Some("strength_recovery".to_string()),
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

fn is_day_active(rec: &DayRecord) -> bool {
    !rec.logs.is_empty() || rec.breaks_taken > 0
}

/// Computes (weekly_streak_weeks, this_week_active_days, full_spine_crowns).
/// A week counts toward the weekly rhythm streak when it has at least 3 active days (Mon–Sun),
/// so weekends off, travel, or movie nights never punish your momentum.
fn compute_weekly_rhythm_and_crowns(
    history: &HashMap<String, DayRecord>,
    current_exercises: &[Exercise],
    now_date: NaiveDate,
) -> (u32, u32, u32) {
    let mut full_spine_crowns: u32 = 0;
    let mut week_active_counts: HashMap<NaiveDate, u32> = HashMap::new();

    for (date_str, rec) in history {
        if rec.full_crown || compute_overall_pct(current_exercises, rec) >= 100 {
            full_spine_crowns += 1;
        }
        if is_day_active(rec) {
            if let Ok(d) = NaiveDate::parse_from_str(date_str, "%Y-%m-%d") {
                let offset = d.weekday().num_days_from_monday() as i64;
                let monday = d - Duration::days(offset);
                *week_active_counts.entry(monday).or_insert(0) += 1;
            }
        }
    }

    let current_monday = now_date - Duration::days(now_date.weekday().num_days_from_monday() as i64);
    let this_week_active_days = *week_active_counts.get(&current_monday).unwrap_or(&0);

    let mut weekly_streak_weeks: u32 = 0;
    let mut cursor_monday = if this_week_active_days >= 3 {
        current_monday
    } else {
        current_monday - Duration::days(7)
    };

    for _ in 0..260 {
        let count = *week_active_counts.get(&cursor_monday).unwrap_or(&0);
        if count >= 3 {
            weekly_streak_weeks += 1;
            cursor_monday -= Duration::days(7);
        } else {
            break;
        }
    }

    (weekly_streak_weeks, this_week_active_days, full_spine_crowns)
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;

    for b in input.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        if b == b'=' {
            break;
        }
        let val: u32 = match b {
            b'A'..=b'Z' => (b - b'A') as u32,
            b'a'..=b'z' => (b - b'a' + 26) as u32,
            b'0'..=b'9' => (b - b'0' + 52) as u32,
            b'+' => 62,
            b'/' => 63,
            _ => return Err("Invalid base64 image payload".to_string()),
        };
        buf = (buf << 6) | val;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Ok(out)
}

impl AppCore {
    fn persist_now(&mut self) {
        let today = today_key();
        let now = now_epoch_secs();
        self.persisted.timer = Some(build_persisted_timer(
            &self.mode,
            self.seconds_remaining,
            &today,
            now,
        ));
        self.ticks_since_persist = 0;
        save_persisted(&self.storage_path, &self.persisted);
    }

    fn apply_today_scheduled_workout(&mut self, today: &str) {
        let wd = presets::weekday_key(Local::now().weekday());
        if let Some(day_cfg) = self.persisted.weekly_schedule.get(wd).cloned() {
            if !day_cfg.exercises.is_empty() {
                self.persisted.exercises = day_cfg.exercises;
                self.persisted.active_preset = ActivePreset {
                    pack_id: day_cfg
                        .pack_id
                        .unwrap_or_else(|| "custom".to_string()),
                    difficulty: day_cfg.difficulty,
                    customized: false,
                    last_rotation_date: Some(today.to_string()),
                };
            }
        }
    }

    fn ensure_today_and_rotation(&mut self) -> bool {
        let today = today_key();
        let mut changed = ensure_weekly_schedule_populated(&mut self.persisted);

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
            self.apply_today_scheduled_workout(&today);
            changed = true;
        }

        if changed {
            self.persist_now();
        }
        changed
    }

    fn snapshot(&mut self, app: &AppHandle) -> RuntimeSnapshot {
        self.ensure_today_and_rotation();
        let today_str = today_key();
        let today_weekday = presets::weekday_key(Local::now().weekday()).to_string();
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

        let (weekly_streak_weeks, this_week_active_days, full_spine_crowns) =
            compute_weekly_rhythm_and_crowns(
                &self.persisted.history,
                &self.persisted.exercises,
                now_date,
            );

        let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);

        RuntimeSnapshot {
            settings: self.persisted.settings.clone(),
            active_preset: self.persisted.active_preset.clone(),
            exercises: self.persisted.exercises.clone(),
            weekly_schedule: self.persisted.weekly_schedule.clone(),
            active_rotation_id: self.persisted.active_rotation_id.clone(),
            today_weekday,
            today: today_rec,
            recent_days,
            streak_days,
            weekly_streak_weeks,
            this_week_active_days,
            full_spine_crowns,
            overall_pct,
            mode: self.mode.clone(),
            seconds_remaining: self.seconds_remaining,
            break_elapsed_seconds: self.break_elapsed_seconds,
            suggested_exercise_id,
            roast_seed: self.roast_seed,
            autostart_enabled,
            idle_seconds: self.idle_seconds,
            app_version: env!("CARGO_PKG_VERSION").to_string(),
            platform_os: std::env::consts::OS.to_string(),
            platform_arch: std::env::consts::ARCH.to_string(),
        }
    }
}

fn update_tray_ui(app: &AppHandle, snap: &RuntimeSnapshot) {
    let cheeky = snap.settings.cheeky_mode;

    let status_text = if cheeky {
        match snap.mode {
            TimerMode::Working => format!(
                "Spine Tax due in {} · {}% vertical",
                format_mmss(snap.seconds_remaining),
                snap.overall_pct
            ),
            TimerMode::Snoozed => format!(
                "Timer bribed: {} · {}% vertical",
                format_mmss(snap.seconds_remaining),
                snap.overall_pct
            ),
            TimerMode::Paused => format!("Time frozen · {}% vertical", snap.overall_pct),
            TimerMode::Reminding => "CODE PRAWN! Check corner popup".to_string(),
            TimerMode::Breaking => format!(
                "Uncurling ({}) · {}% vertical",
                format_mmss(snap.break_elapsed_seconds),
                snap.overall_pct
            ),
        }
    } else {
        match snap.mode {
            TimerMode::Working => format!(
                "Next break: {} · {}% today",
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
        }
    };

    if let Some(handles) = app.try_state::<TrayHandles>() {
        let _ = handles.status_item.set_text(&status_text);
        if cheeky {
            let _ = handles
                .take_break_item
                .set_text("Emergency Unfold (Take Break)");
            let _ = handles
                .snooze_item
                .set_text(format!("Bribe Timer ({}m Snooze)", snap.settings.snooze_min));
            let _ = handles.pause_item.set_text(if snap.mode == TimerMode::Paused {
                "Unfreeze Time (Resume)"
            } else {
                "Freeze Time (Pause)"
            });
            let _ = handles.reset_item.set_text("Reset Prawn Clock");
            let _ = handles.open_item.set_text("Open Spine HQ");
            let _ = handles.pill_item.set_text(
                if snap.settings.floating_pill_enabled {
                    "Hide Floating Prawn Pill"
                } else {
                    "Show Floating Prawn Pill"
                },
            );
            let _ = handles.test_popup_item.set_text("Summon Shrimp Alert");
            let _ = handles.quit_item.set_text("Abandon Spine (Quit)");
        } else {
            let _ = handles.take_break_item.set_text("Take Break Now");
            let _ = handles
                .snooze_item
                .set_text(format!("Snooze {}m", snap.settings.snooze_min));
            let _ = handles.pause_item.set_text(if snap.mode == TimerMode::Paused {
                "Resume Timer"
            } else {
                "Pause Timer"
            });
            let _ = handles.reset_item.set_text("Reset Work Timer");
            let _ = handles.open_item.set_text("Open Dashboard");
            let _ = handles.pill_item.set_text(
                if snap.settings.floating_pill_enabled {
                    "Hide Mini Timer Pill"
                } else {
                    "Show Mini Timer Pill"
                },
            );
            let _ = handles.test_popup_item.set_text("Test Corner Popup");
            let _ = handles.quit_item.set_text("Quit Unshrimp");
        }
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
                TimerMode::Reminding => if cheeky { "UNFOLD!" } else { "Move!" }.to_string(),
                TimerMode::Breaking => format!("Break {}", format_mmss(snap.break_elapsed_seconds)),
            };
            let _ = tray.set_title(Some(&short));
        }
    }
}

fn sync_pill_from_snapshot(app: &AppHandle, snap: &RuntimeSnapshot, force_reposition: bool) {
    popup::sync_pill_visibility(
        app,
        snap.settings.floating_pill_enabled,
        &snap.mode,
        &snap.settings.popup_corner,
        snap.settings.pill_position,
        force_reposition,
    );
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

fn persist_before_exit(app: &AppHandle) {
    if let Some(state) = app.try_state::<SharedState>() {
        if let Ok(mut core) = state.0.lock() {
            core.persist_now();
        }
    }
}

fn trigger_reminder_internal(app: &AppHandle) -> RuntimeSnapshot {
    let (snap, corner, play_sound) = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.mode = TimerMode::Reminding;
        core.roast_seed = core.roast_seed.wrapping_add(1);
        core.persist_now();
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
        core.persist_now();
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
        core.persist_now();
        core.snapshot(app)
    };
    popup::hide_popup(app);
    sync_pill_from_snapshot(app, &snap, false);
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
        core.persist_now();
        core.snapshot(app)
    };
    popup::hide_popup(app);
    sync_pill_from_snapshot(app, &snap, false);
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
        core.persist_now();
        core.snapshot(app)
    };
    popup::hide_popup(app);
    sync_pill_from_snapshot(app, &snap, false);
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
        core.persist_now();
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
        core.persist_now();
        core.snapshot(app)
    };
    popup::hide_popup(app);
    sync_pill_from_snapshot(app, &snap, false);
    broadcast_state(app, &snap);
    snap
}

fn toggle_floating_pill_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.persisted.settings.floating_pill_enabled =
            !core.persisted.settings.floating_pill_enabled;
        core.persist_now();
        core.snapshot(app)
    };
    sync_pill_from_snapshot(app, &snap, false);
    broadcast_state(app, &snap);
    snap
}

fn reset_pill_position_internal(app: &AppHandle) -> RuntimeSnapshot {
    let snap = {
        let state = app.state::<SharedState>();
        let mut core = state.0.lock().unwrap();
        core.persisted.settings.pill_position = None;
        core.persisted.settings.floating_pill_enabled = true;
        core.persist_now();
        core.snapshot(app)
    };
    sync_pill_from_snapshot(app, &snap, true);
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
            category: Some(ex.category),
        };

        let today = today_key();
        let exercises_snapshot = core.persisted.exercises.clone();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.logs.insert(0, entry);
            if compute_overall_pct(&exercises_snapshot, rec) >= 100 {
                rec.full_crown = true;
            }
        }
        core.persist_now();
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
        let exercises_snapshot = core.persisted.exercises.clone();
        if let Some(rec) = core.persisted.history.get_mut(&today) {
            rec.logs.retain(|l| l.id != log_id);
            rec.full_crown = compute_overall_pct(&exercises_snapshot, rec) >= 100;
        }
        core.persist_now();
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
        core.persist_now();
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
    let (snap, corner, popup_visible, reposition_pill) = {
        let mut core = state.0.lock().unwrap();
        let prev_interval = core.persisted.settings.work_interval_min;
        let prev_rotation = core.persisted.settings.weekly_rotation;
        let prev_corner = core.persisted.settings.popup_corner.clone();

        let mut next = settings;
        next.work_interval_min = next.work_interval_min.clamp(1, 180);
        next.snooze_min = next.snooze_min.clamp(1, 120);
        next.idle_threshold_min = next.idle_threshold_min.clamp(1, 60);
        next.autostart_initialized = core.persisted.settings.autostart_initialized;
        // Preserve the user's dragged pill position so changing unrelated settings never resets it
        next.pill_position = core.persisted.settings.pill_position;

        if next.work_interval_min != prev_interval && core.mode == TimerMode::Working {
            if core.seconds_remaining == prev_interval * 60 {
                core.seconds_remaining = next.work_interval_min * 60;
            } else {
                core.seconds_remaining = core
                    .seconds_remaining
                    .min(next.work_interval_min * 60);
            }
        }

        let reposition_pill = next.popup_corner != prev_corner && next.pill_position.is_none();
        core.persisted.settings = next.clone();

        if next.weekly_rotation && !prev_rotation {
            core.persisted.active_preset.last_rotation_date = None;
            core.ensure_today_and_rotation();
        }

        core.persist_now();
        let popup_visible = matches!(core.mode, TimerMode::Reminding | TimerMode::Breaking);
        let snap = core.snapshot(&app);
        (snap, next.popup_corner, popup_visible, reposition_pill)
    };

    if popup_visible {
        let h = if snap.mode == TimerMode::Breaking {
            popup::POPUP_BREAK_DEFAULT_HEIGHT
        } else {
            popup::POPUP_REMINDER_HEIGHT
        };
        popup::position_and_size_popup(&app, &corner, h);
    }

    sync_pill_from_snapshot(&app, &snap, reposition_pill);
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
        core.persisted.exercises = exercises.clone();
        if let Some(preset) = active_preset {
            core.persisted.active_preset = preset;
        } else {
            core.persisted.active_preset.customized = true;
        }
        // Keep today's weekly schedule slot in sync if weekly rotation is active
        if core.persisted.settings.weekly_rotation {
            let wd = presets::weekday_key(Local::now().weekday()).to_string();
            let diff = core.persisted.active_preset.difficulty.clone();
            core.persisted.weekly_schedule.insert(
                wd.clone(),
                DayWorkoutConfig {
                    label: format!("Custom {}", wd),
                    pack_id: None,
                    difficulty: diff,
                    exercises,
                },
            );
            core.persisted.active_rotation_id = None;
        }
        core.persist_now();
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
            core.persisted.settings.weekly_rotation = false;
            core.persisted.exercises = pack_exercises;
            core.persisted.active_preset = ActivePreset {
                pack_id,
                difficulty,
                customized: false,
                last_rotation_date: Some(today_key()),
            };
        }
        core.persist_now();
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn apply_rotation_template(
    app: AppHandle,
    state: State<'_, SharedState>,
    template_id: String,
    difficulty: Difficulty,
) -> RuntimeSnapshot {
    let snap = {
        let mut core = state.0.lock().unwrap();
        core.persisted.weekly_schedule =
            presets::build_rotation_schedule(&template_id, &difficulty);
        core.persisted.active_rotation_id = Some(template_id);
        core.persisted.settings.weekly_rotation = true;
        let today = today_key();
        core.apply_today_scheduled_workout(&today);
        core.persist_now();
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    snap
}

#[tauri::command]
fn save_day_schedule(
    app: AppHandle,
    state: State<'_, SharedState>,
    day: String,
    config: DayWorkoutConfig,
) -> Result<RuntimeSnapshot, String> {
    if !presets::WEEKDAYS.contains(&day.as_str()) {
        return Err(format!("Invalid weekday: {}", day));
    }
    if config.exercises.is_empty() {
        return Err("Keep at least one activity configured for this day".to_string());
    }
    let snap = {
        let mut core = state.0.lock().unwrap();
        core.persisted.weekly_schedule.insert(day.clone(), config);
        core.persisted.active_rotation_id = None;
        core.persisted.settings.weekly_rotation = true;
        let today_wd = presets::weekday_key(Local::now().weekday());
        if day == today_wd {
            let today = today_key();
            core.apply_today_scheduled_workout(&today);
        }
        core.persist_now();
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    Ok(snap)
}

#[tauri::command]
fn complete_onboarding(
    app: AppHandle,
    state: State<'_, SharedState>,
    settings: Settings,
    autostart_enabled: bool,
    setup_mode: String,
    pack_id: Option<String>,
    rotation_template_id: Option<String>,
    difficulty: Difficulty,
) -> RuntimeSnapshot {
    let manager = app.autolaunch();
    if autostart_enabled {
        let _ = manager.enable();
    } else {
        let _ = manager.disable();
    }

    let snap = {
        let mut core = state.0.lock().unwrap();
        let mut next = settings;
        next.work_interval_min = next.work_interval_min.clamp(1, 180);
        next.snooze_min = next.snooze_min.clamp(1, 120);
        next.idle_threshold_min = next.idle_threshold_min.clamp(1, 60);
        next.autostart_initialized = true;
        next.onboarding_completed = true;
        next.pill_position = None;

        if setup_mode == "weekly" {
            next.weekly_rotation = true;
            let tpl = rotation_template_id.unwrap_or_else(|| "strength_recovery".to_string());
            core.persisted.weekly_schedule = presets::build_rotation_schedule(&tpl, &difficulty);
            core.persisted.active_rotation_id = Some(tpl);
            core.persisted.settings = next;
            let today = today_key();
            core.apply_today_scheduled_workout(&today);
        } else {
            next.weekly_rotation = false;
            let pid = pack_id.unwrap_or_else(|| "balanced".to_string());
            core.persisted.exercises = presets::build_pack_exercises(&pid, &difficulty);
            core.persisted.active_preset = ActivePreset {
                pack_id: pid,
                difficulty,
                customized: false,
                last_rotation_date: Some(today_key()),
            };
            core.persisted.settings = next;
        }

        // Start a fresh countdown matching the newly configured break interval
        core.mode = TimerMode::Working;
        core.break_elapsed_seconds = 0;
        core.seconds_remaining = core.persisted.settings.work_interval_min * 60;
        core.persist_now();
        core.snapshot(&app)
    };

    sync_pill_from_snapshot(&app, &snap, true);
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
        core.persist_now();
        core.snapshot(&app)
    };
    broadcast_state(&app, &snap);
    Ok(snap)
}

#[tauri::command]
fn toggle_floating_pill(app: AppHandle) -> RuntimeSnapshot {
    toggle_floating_pill_internal(&app)
}

#[tauri::command]
fn reset_pill_position(app: AppHandle) -> RuntimeSnapshot {
    reset_pill_position_internal(&app)
}

#[tauri::command]
fn get_history(state: State<'_, SharedState>) -> HashMap<String, DayRecord> {
    let core = state.0.lock().unwrap();
    core.persisted.history.clone()
}

#[tauri::command]
fn save_recap_png(
    app: AppHandle,
    filename: String,
    png_base64: String,
) -> Result<String, String> {
    let clean_name: String = filename
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '.')
        .collect();
    let trimmed = clean_name.trim_matches('.');
    let safe_name = if trimmed.is_empty() {
        "unshrimp-recap.png".to_string()
    } else if trimmed.ends_with(".png") {
        trimmed.to_string()
    } else {
        format!("{trimmed}.png")
    };

    let bytes = decode_base64(&png_base64)?;
    if bytes.len() < 8 || &bytes[0..8] != b"\x89PNG\r\n\x1a\n" {
        return Err("Invalid PNG image bytes".to_string());
    }

    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().desktop_dir())
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Could not resolve Downloads directory: {e}"))?;

    fs::create_dir_all(&dir).map_err(|e| format!("Could not prepare directory: {e}"))?;

    let mut target = dir.join(&safe_name);
    if target.exists() {
        let stem = safe_name.trim_end_matches(".png");
        let stamp = Local::now().format("%H%M%S");
        target = dir.join(format!("{stem}-{stamp}.png"));
    }

    fs::write(&target, &bytes).map_err(|e| format!("Could not write PNG file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn reveal_saved_file(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .reveal_item_in_dir(PathBuf::from(path))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    persist_before_exit(&app);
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
                        core.persist_now();
                    }
                    if rotated {
                        snapshot_opt = Some(core.snapshot(&app));
                    }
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
                        core.ticks_since_persist += 1;
                        if core.ticks_since_persist >= TIMER_PERSIST_INTERVAL_SECS {
                            core.persist_now();
                        }
                        snapshot_opt = Some(core.snapshot(&app));
                    } else {
                        core.seconds_remaining = 0;
                        core.mode = TimerMode::Reminding;
                        core.roast_seed = core.roast_seed.wrapping_add(1);
                        core.persist_now();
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
        // Keep a single running instance: re-launching the shortcut focuses the existing app & preserves the live timer!
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();

            let storage_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            let storage_path = storage_dir.join("unshrimp-state.json");
            #[allow(unused_mut)]
            let mut persisted = load_persisted(&storage_path);

            #[cfg(not(debug_assertions))]
            if !persisted.settings.autostart_initialized {
                let _ = app.autolaunch().enable();
                persisted.settings.autostart_initialized = true;
                save_persisted(&storage_path, &persisted);
            }

            let today = today_key();
            let now_secs = now_epoch_secs();
            let (restored_mode, restored_secs) = restore_timer(
                persisted.timer.as_ref(),
                persisted.settings.work_interval_min,
                &today,
                now_secs,
            );

            let mut core = AppCore {
                persisted,
                mode: restored_mode,
                seconds_remaining: restored_secs,
                break_elapsed_seconds: 0,
                roast_seed: 0,
                idle_seconds: 0,
                idle_reset_triggered: false,
                ticks_since_persist: 0,
                storage_path,
            };
            core.persist_now();
            let initial_snap = core.snapshot(&handle);

            app.manage(SharedState(Mutex::new(core)));

            // Build native system tray / menu bar menu
            let status_item = MenuItem::with_id(
                app,
                "status",
                "Spine Tax due in 45:00",
                false,
                None::<&str>,
            )?;
            let take_break_item = MenuItem::with_id(
                app,
                "take-break",
                "Emergency Unfold (Take Break)",
                true,
                None::<&str>,
            )?;
            let snooze_item = MenuItem::with_id(
                app,
                "snooze",
                format!("Bribe Timer ({}m Snooze)", initial_snap.settings.snooze_min),
                true,
                None::<&str>,
            )?;
            let pause_item = MenuItem::with_id(
                app,
                "toggle-pause",
                "Freeze Time (Pause)",
                true,
                None::<&str>,
            )?;
            let reset_item = MenuItem::with_id(
                app,
                "reset-timer",
                "Reset Prawn Clock",
                true,
                None::<&str>,
            )?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let open_item = MenuItem::with_id(
                app,
                "open-dashboard",
                "Open Spine HQ",
                true,
                None::<&str>,
            )?;
            let pill_item = MenuItem::with_id(
                app,
                "toggle-pill",
                if initial_snap.settings.floating_pill_enabled {
                    "Hide Floating Prawn Pill"
                } else {
                    "Show Floating Prawn Pill"
                },
                true,
                None::<&str>,
            )?;
            let test_popup_item = MenuItem::with_id(
                app,
                "test-popup",
                "Summon Shrimp Alert",
                true,
                None::<&str>,
            )?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(
                app,
                "quit",
                "Abandon Spine (Quit)",
                true,
                None::<&str>,
            )?;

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
                    &pill_item,
                    &test_popup_item,
                    &quit_item,
                ],
            )?;

            app.manage(TrayHandles {
                status_item,
                take_break_item,
                snooze_item,
                pause_item,
                reset_item,
                open_item,
                pill_item,
                test_popup_item,
                quit_item,
            });

            let mut tray_builder = TrayIconBuilder::with_id(TRAY_ID)
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .tooltip("Unshrimp — Department of Crustacean Ergonomics")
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
                    "toggle-pill" => {
                        let _ = toggle_floating_pill_internal(app);
                    }
                    "test-popup" => {
                        let _ = trigger_reminder_internal(app);
                    }
                    "quit" => {
                        persist_before_exit(app);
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
                let handle_clone = handle.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        persist_before_exit(&handle_clone);
                        let _ = win_clone.hide();
                    }
                });

                let launched_minimized = std::env::args().any(|a| a == "--minimized");
                if !launched_minimized {
                    let _ = main_win.show();
                    let _ = main_win.set_focus();
                }
            }

            // Remember dragged pill position and prevent accidental permanent close
            if let Some(pill_win) = app.get_webview_window("pill") {
                let pill_clone = pill_win.clone();
                let handle_clone = handle.clone();
                pill_win.on_window_event(move |event| match event {
                    WindowEvent::CloseRequested { api, .. } => {
                        api.prevent_close();
                        let _ = pill_clone.hide();
                    }
                    WindowEvent::Moved(pos) => {
                        if pill_clone.is_visible().unwrap_or(false) {
                            if let Some(state) = handle_clone.try_state::<SharedState>() {
                                if let Ok(mut core) = state.0.lock() {
                                    core.persisted.settings.pill_position = Some((pos.x, pos.y));
                                }
                            }
                        }
                    }
                    _ => {}
                });
            }

            sync_pill_from_snapshot(&handle, &initial_snap, true);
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
            apply_rotation_template,
            save_day_schedule,
            complete_onboarding,
            resize_popup,
            open_dashboard,
            set_autostart,
            toggle_floating_pill,
            reset_pill_position,
            get_history,
            save_recap_png,
            reveal_saved_file,
            quit_app
        ])
        .build(tauri::generate_context!())
        .expect("error while building Unshrimp");

    app.run(|app_handle, event| match event {
        tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit => {
            persist_before_exit(app_handle);
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen {
            has_visible_windows,
            ..
        } => {
            if !has_visible_windows {
                show_main_window(app_handle);
            }
        }
        _ => {}
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{ActivityCategory, Unit};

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
        assert!(medium
            .iter()
            .all(|e| e.video_url.starts_with("https://www.youtube.com/watch?v=")));
    }

    #[test]
    fn mobility_packs_and_weekly_rotations_build_cleanly() {
        let desk_mob = presets::build_pack_exercises("desk_mobility", &Difficulty::Medium);
        let neck_wrist = presets::build_pack_exercises("neck_wrist_relief", &Difficulty::Medium);
        assert_eq!(desk_mob.len(), 4);
        assert_eq!(neck_wrist.len(), 4);
        assert!(desk_mob
            .iter()
            .all(|e| e.category == ActivityCategory::Mobility));
        assert!(neck_wrist
            .iter()
            .all(|e| e.video_url.starts_with("https://www.youtube.com/watch?v=")));

        for tpl in [
            "strength_recovery",
            "alternating_mix",
            "office_zero_sweat",
            "pure_mobility",
        ] {
            let sched = presets::build_rotation_schedule(tpl, &Difficulty::Medium);
            assert_eq!(sched.len(), 7);
            for d in presets::WEEKDAYS {
                assert!(sched.contains_key(d));
                assert!(!sched[d].exercises.is_empty());
            }
        }
    }

    #[test]
    fn progress_and_suggestion_pick_least_completed_activity() {
        let exercises = presets::build_pack_exercises("balanced", &Difficulty::Medium);
        let mut day = DayRecord {
            date: "2026-12-27".to_string(),
            ..Default::default()
        };
        assert_eq!(compute_overall_pct(&exercises, &day), 0);

        day.logs.push(ActivityLog {
            id: "1".to_string(),
            exercise_id: "pushups".to_string(),
            exercise_name: "Push-ups".to_string(),
            unit: Unit::Reps,
            amount: 50,
            time: "10:00 AM".to_string(),
            timestamp: 1,
            category: Some(ActivityCategory::Strength),
        });
        assert_eq!(compute_overall_pct(&exercises, &day), 25);
        let next = pick_suggested_exercise(&exercises, &day);
        assert_ne!(next.as_deref(), Some("pushups"));
    }

    #[test]
    fn timer_persists_across_close_and_reopen() {
        let now = 1_700_000_000;
        let saved = build_persisted_timer(&TimerMode::Working, 1800, "2026-12-29", now);

        // Reopen 30 seconds later -> resumes at 1770s (does NOT reset to 2700s!)
        let (mode, secs) = restore_timer(Some(&saved), 45, "2026-12-29", now + 30);
        assert_eq!(mode, TimerMode::Working);
        assert_eq!(secs, 1770);

        // Reopen after paused -> exact frozen remaining seconds preserved
        let paused = build_persisted_timer(&TimerMode::Paused, 1234, "2026-12-29", now);
        let (pmode, psecs) = restore_timer(Some(&paused), 45, "2026-12-29", now + 600);
        assert_eq!(pmode, TimerMode::Paused);
        assert_eq!(psecs, 1234);

        // Expired while briefly closed (closed with 1m left, reopened 3m later) -> 5s grace
        let nearly_done = build_persisted_timer(&TimerMode::Snoozed, 60, "2026-12-29", now);
        let (emode, esecs) = restore_timer(Some(&nearly_done), 45, "2026-12-29", now + 180);
        assert_eq!(emode, TimerMode::Snoozed);
        assert_eq!(esecs, 5);

        // Next morning (different date) -> fresh full interval
        let (nmode, nsecs) = restore_timer(Some(&saved), 45, "2026-12-30", now + 300);
        assert_eq!(nmode, TimerMode::Working);
        assert_eq!(nsecs, 45 * 60);

        // Closed for longer than a full work interval (e.g. 2 hours) -> fresh interval
        let (lmode, lsecs) = restore_timer(Some(&saved), 45, "2026-12-29", now + 7200);
        assert_eq!(lmode, TimerMode::Working);
        assert_eq!(lsecs, 45 * 60);
    }

    #[test]
    fn weekly_rhythm_and_crowns_ignore_off_days() {
        let exercises = presets::build_pack_exercises("balanced", &Difficulty::Light);
        let mut history = HashMap::new();

        // Week of 2026-12-14 (Mon): Mon, Wed, Fri active -> qualifies (3 days)
        for d in ["2026-12-14", "2026-12-16", "2026-12-18"] {
            history.insert(
                d.to_string(),
                DayRecord {
                    date: d.to_string(),
                    breaks_taken: 2,
                    full_crown: d == "2026-12-14",
                    ..Default::default()
                },
            );
        }

        // Week of 2026-12-21 (Mon): Mon, Tue, Thu active -> qualifies (3 days)
        for d in ["2026-12-21", "2026-12-22", "2026-12-24"] {
            history.insert(
                d.to_string(),
                DayRecord {
                    date: d.to_string(),
                    breaks_taken: 1,
                    full_crown: d == "2026-12-24",
                    ..Default::default()
                },
            );
        }

        // Current week of 2026-12-28 (Mon): only Tue active so far (1 day) -> previous 2-week streak stays intact!
        history.insert(
            "2026-12-29".to_string(),
            DayRecord {
                date: "2026-12-29".to_string(),
                breaks_taken: 1,
                ..Default::default()
            },
        );

        let now = NaiveDate::from_ymd_opt(2026, 12, 30).unwrap();
        let (weeks, this_wk, crowns) = compute_weekly_rhythm_and_crowns(&history, &exercises, now);
        assert_eq!(weeks, 2);
        assert_eq!(this_wk, 1);
        assert_eq!(crowns, 2);
    }

    #[test]
    fn decode_base64_validates_and_decodes() {
        assert_eq!(decode_base64("SGVsbG8=").unwrap(), b"Hello");
        assert_eq!(decode_base64("dW5zaHJpbXA=").unwrap(), b"unshrimp");
        assert!(decode_base64("not!valid@base64").is_err());
    }
}
