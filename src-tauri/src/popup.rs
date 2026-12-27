use crate::models::PopupCorner;
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, Size};

pub const POPUP_WIDTH: f64 = 388.0;
pub const POPUP_REMINDER_HEIGHT: f64 = 244.0;
pub const POPUP_BREAK_DEFAULT_HEIGHT: f64 = 540.0;
const EDGE_MARGIN_LOGICAL: f64 = 18.0;

pub fn position_and_size_popup(app: &AppHandle, corner: &PopupCorner, height: f64) {
    let Some(popup) = app.get_webview_window("popup") else {
        return;
    };

    let clamped_h = height.clamp(190.0, 680.0);
    let _ = popup.set_size(Size::Logical(LogicalSize::new(POPUP_WIDTH, clamped_h)));

    let monitor = popup
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| popup.primary_monitor().ok().flatten());

    if let Some(m) = monitor {
        let scale = m.scale_factor();
        let work = m.work_area();
        let win_w = (POPUP_WIDTH * scale).round() as i32;
        let win_h = (clamped_h * scale).round() as i32;
        let margin = (EDGE_MARGIN_LOGICAL * scale).round() as i32;

        let work_left = work.position.x;
        let work_top = work.position.y;
        let work_right = work_left + work.size.width as i32;
        let work_bottom = work_top + work.size.height as i32;

        let (x, y) = match corner {
            PopupCorner::BottomRight => (work_right - win_w - margin, work_bottom - win_h - margin),
            PopupCorner::TopRight => (work_right - win_w - margin, work_top + margin),
            PopupCorner::BottomLeft => (work_left + margin, work_bottom - win_h - margin),
            PopupCorner::TopLeft => (work_left + margin, work_top + margin),
        };

        let _ = popup.set_position(PhysicalPosition::new(x, y));
    }
}

/// Shows the compact corner reminder WITHOUT stealing keyboard focus from the user's active app.
pub fn show_reminder_popup(app: &AppHandle, corner: &PopupCorner) {
    let Some(popup) = app.get_webview_window("popup") else {
        return;
    };
    let _ = popup.set_always_on_top(true);
    let _ = popup.set_visible_on_all_workspaces(true);
    position_and_size_popup(app, corner, POPUP_REMINDER_HEIGHT);
    let _ = popup.show();
}

/// Expands the corner popup for active break logging & focuses it so rep inputs work smoothly.
pub fn show_break_popup(app: &AppHandle, corner: &PopupCorner) {
    let Some(popup) = app.get_webview_window("popup") else {
        return;
    };
    let _ = popup.set_always_on_top(true);
    let _ = popup.set_visible_on_all_workspaces(true);
    position_and_size_popup(app, corner, POPUP_BREAK_DEFAULT_HEIGHT);
    let _ = popup.show();
    let _ = popup.set_focus();
}

pub fn hide_popup(app: &AppHandle) {
    if let Some(popup) = app.get_webview_window("popup") {
        let _ = popup.hide();
    }
}
