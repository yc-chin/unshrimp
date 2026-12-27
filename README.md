# 🦐 Unshrimp

> **Degremlinize your spine, one break at a time.**

**Unshrimp** is a lightweight, 100% free, cross-platform desktop app (macOS, Windows, Linux) built with **Tauri v2 + React + TypeScript**. It runs silently in your menu bar / system tray, auto-launches at login, slides a non-focus-stealing actionable reminder into the corner of your screen when it's time to move, and helps you knock out daily micro-workout goals.

---

## Features

- **Silent Background Execution & Auto-Launch at Login**
  - Lives in the macOS menu bar / Windows & Linux system tray (`~15 MB` idle footprint).
  - Closing the dashboard hides it cleanly to the tray while the Rust timer keeps ticking accurately.
  - Native launch-at-login (`tauri-plugin-autostart`) boots silently into the tray with `--minimized` (toggleable anytime in **Settings**).
- **Non-Focus-Stealing Actionable Corner Popup**
  - Slides into your chosen screen corner (`Top-Left`, `Top-Right`, `Bottom-Left`, `Bottom-Right`) without hijacking your keyboard cursor.
  - One-click **Unfold & Move** (take break), **Snooze** (customizable duration), or **Stay Prawn** (skip).
  - Optional **Polite HR Mode** toggle in Settings for screen-sharing calls!
- **Active Break Timer & Micro-Workout Logger**
  - Expanding the popup starts a break timer, lets you log any configured activity (`reps` or timed `sec` holds), includes a **built-in hold countdown timer** (e.g., 30s Glute Bridge or Forearm Plank), and tracks live daily progress + 7-day streaks.
- **Muscle Group Presets × Difficulty Tiers + Full Self-Customisation**
  - **3 Difficulty Tiers:** Light (*Barely Sweating*), Medium (*Respectable Human*), Hard (*Desk Olympian*).
  - **5 Muscle Group Packs:** Balanced Full-Body, Upper Body & Desk Posture, Core & Spine Stability, Lower Body & Circulation, and Office / No-Floor Mobility.
  - Optional **Weekday Auto-Rotation** for recovery splits, plus a filterable **Exercise Library**, full inline editing, and custom activity creation.
- **Form Cues & Verified YouTube Tutorials**
  - Every preset exercise includes quick posture cues and a verified YouTube video link (opening in your default browser), and custom activities can store your own guide URLs.
- **OS Idle Auto-Reset**
  - Automatically pauses and resets the work interval if you step away from your keyboard/mouse (configurable threshold, default 5 minutes).

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm**
- **Rust toolchain** (`rustup.rs`)
- Platform-specific Tauri v2 prerequisites:
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
  - **Windows:** Microsoft C++ Build Tools + WebView2 (preinstalled on Windows 10/11)
  - **Linux (Ubuntu/Debian):**
    ```bash
    sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev patchelf libxss-dev
    ```

### Run in Dev Mode
```bash
npm install
npm run tauri dev
```

### Build a Native Desktop Installer
```bash
npm run tauri build
```
Installers are output to `src-tauri/target/release/bundle/`:
- **macOS:** `.dmg` / `.app`
- **Windows:** `.msi` / `.exe` (NSIS)
- **Linux:** `.AppImage` / `.deb`

### Free Automated Cross-Platform Releases
Push a version tag (e.g., `git tag v0.1.0 && git push --tags`) or run **Actions → Build Cross-Platform Installers** on GitHub to automatically compile installers for macOS (Apple Silicon & Intel), Windows, and Linux.
