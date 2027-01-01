use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum MuscleGroup {
    Upper,
    Core,
    Lower,
    Posture,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum ActivityCategory {
    #[default]
    Strength,
    Mobility,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Unit {
    Reps,
    Sec,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Difficulty {
    Light,
    Medium,
    Hard,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum PopupCorner {
    BottomRight,
    TopRight,
    BottomLeft,
    TopLeft,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum TimerMode {
    Working,
    Snoozed,
    Paused,
    Reminding,
    Breaking,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Exercise {
    pub id: String,
    pub name: String,
    pub muscle_group: MuscleGroup,
    #[serde(default)]
    pub category: ActivityCategory,
    pub muscles: String,
    pub unit: Unit,
    pub per_break: u32,
    pub daily_goal: u32,
    pub color_key: String,
    pub video_url: String,
    pub video_title: String,
    pub cues: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DayWorkoutConfig {
    pub label: String,
    #[serde(default)]
    pub pack_id: Option<String>,
    pub difficulty: Difficulty,
    pub exercises: Vec<Exercise>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityLog {
    pub id: String,
    pub exercise_id: String,
    pub exercise_name: String,
    pub unit: Unit,
    pub amount: u32,
    pub time: String,
    pub timestamp: i64,
    #[serde(default)]
    pub category: Option<ActivityCategory>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DayRecord {
    pub date: String,
    pub logs: Vec<ActivityLog>,
    pub breaks_taken: u32,
    pub snoozed: u32,
    pub skipped: u32,
    #[serde(default)]
    pub full_crown: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub work_interval_min: u32,
    pub snooze_min: u32,
    pub popup_corner: PopupCorner,
    pub sound_enabled: bool,
    pub idle_reset_enabled: bool,
    pub idle_threshold_min: u32,
    pub weekly_rotation: bool,
    pub cheeky_mode: bool,
    #[serde(default)]
    pub autostart_initialized: bool,
    #[serde(default = "default_true")]
    pub floating_pill_enabled: bool,
    #[serde(default)]
    pub pill_position: Option<(i32, i32)>,
    #[serde(default)]
    pub onboarding_completed: bool,
    #[serde(default = "default_true")]
    pub update_checks_enabled: bool,
    #[serde(default)]
    pub dismissed_update_version: Option<String>,
    #[serde(default)]
    pub dismissed_recap_key: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            work_interval_min: 45,
            snooze_min: 10,
            popup_corner: PopupCorner::BottomRight,
            sound_enabled: true,
            idle_reset_enabled: true,
            idle_threshold_min: 5,
            weekly_rotation: false,
            cheeky_mode: true,
            autostart_initialized: false,
            floating_pill_enabled: true,
            pill_position: None,
            onboarding_completed: false,
            update_checks_enabled: true,
            dismissed_update_version: None,
            dismissed_recap_key: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivePreset {
    pub pack_id: String,
    pub difficulty: Difficulty,
    pub customized: bool,
    #[serde(default)]
    pub last_rotation_date: Option<String>,
}

impl Default for ActivePreset {
    fn default() -> Self {
        Self {
            pack_id: "balanced".to_string(),
            difficulty: Difficulty::Medium,
            customized: false,
            last_rotation_date: None,
        }
    }
}

/// Persisted timer state so closing and reopening Unshrimp resumes your countdown instead of resetting.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedTimer {
    pub mode: TimerMode,
    pub seconds_remaining: u32,
    pub target_epoch_secs: Option<i64>,
    pub saved_date: String,
    pub saved_at_epoch_secs: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedState {
    pub settings: Settings,
    pub active_preset: ActivePreset,
    pub exercises: Vec<Exercise>,
    pub history: HashMap<String, DayRecord>,
    #[serde(default)]
    pub timer: Option<PersistedTimer>,
    #[serde(default)]
    pub weekly_schedule: HashMap<String, DayWorkoutConfig>,
    #[serde(default)]
    pub active_rotation_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DaySummary {
    pub date: String,
    pub label: String,
    pub breaks_taken: u32,
    pub total_entries: usize,
    pub goal_pct: u32,
    pub is_today: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSnapshot {
    pub settings: Settings,
    pub active_preset: ActivePreset,
    pub exercises: Vec<Exercise>,
    pub weekly_schedule: HashMap<String, DayWorkoutConfig>,
    pub active_rotation_id: Option<String>,
    pub today_weekday: String,
    pub today: DayRecord,
    pub recent_days: Vec<DaySummary>,
    pub streak_days: u32,
    pub weekly_streak_weeks: u32,
    pub this_week_active_days: u32,
    pub full_spine_crowns: u32,
    pub overall_pct: u32,
    pub mode: TimerMode,
    pub seconds_remaining: u32,
    pub break_elapsed_seconds: u32,
    pub suggested_exercise_id: Option<String>,
    pub roast_seed: u32,
    pub autostart_enabled: bool,
    pub idle_seconds: u64,
    pub app_version: String,
    pub platform_os: String,
    pub platform_arch: String,
}
