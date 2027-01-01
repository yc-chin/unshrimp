# 🦐 Unshrimp

> **Degremlinize your spine, one break at a time.**

**Unshrimp** is a free desktop app for **Windows, Mac, and Linux** that sits quietly in the background, nudges you in the corner of your screen when it's time to get up and move, and helps you track daily micro-workout goals (push-ups, squats, sit-ups, glute bridges, stretches, and your own custom exercises).

---

## ⬇️ Download & Install (No Coding Needed)

You do **not** need to install any developer tools or use a terminal. Just download the installer for your computer:

👉 **[Download the Latest Version of Unshrimp](https://github.com/yc-chin/unshrimp/releases/latest)**  
📄 **[1-Page Visual Quickstart (PDF)](./docs/Unshrimp-Quickstart.pdf)** *(best for printing or sharing — 1 page with visuals)*  
📖 **[Full Plain-English User Guide](./USER_GUIDE.md)** *(detailed walkthrough & troubleshooting)*

Scroll down to the **Assets** section on that page and pick the file for your system:

| Your Computer | File to Download |
| :--- | :--- |
| **Windows 10 / 11** | `Unshrimp_*_x64-setup.exe` *(recommended)* |
| **Mac (M1 / M2 / M3 / M4 — 2020 or newer)** | `Unshrimp_*_aarch64.dmg` |
| **Mac (Older Intel Mac)** | `Unshrimp_*_x64.dmg` |
| **Linux (Ubuntu / Debian)** | `Unshrimp_*_amd64.deb` |
| **Linux (Other)** | `Unshrimp_*_amd64.AppImage` |

---

### 🪟 Windows Installation (1 Minute)

1. Download **`Unshrimp_*_x64-setup.exe`** from the [Releases page](https://github.com/yc-chin/unshrimp/releases/latest).
2. Double-click the downloaded `.exe` file.
3. **If you see a blue popup saying *"Windows protected your PC"*:**
   - This is normal for free open-source apps that don't pay for a commercial Windows code-signing certificate.
   - Click **`More info`** → click **`Run anyway`**.
4. Click **Next → Install → Finish** (no administrator password required!).
5. Unshrimp will open and add a tiny shrimp icon to your **system tray** (bottom-right near the clock; click the `^` arrow if hidden).

---

### 🍎 Mac Installation (1 Minute)

1. Download **`Unshrimp_*_aarch64.dmg`** *(for M1/M2/M3/M4 Macs)* or **`Unshrimp_*_x64.dmg`** *(for older Intel Macs)* from the [Releases page](https://github.com/yc-chin/unshrimp/releases/latest).
   - *Not sure which Mac you have?* Click the **Apple menu ()** in the top-left → **About This Mac**. If **Chip** says Apple M1/M2/M3/M4, choose `aarch64.dmg`. If **Processor** says Intel, choose `x64.dmg`.
2. Double-click the `.dmg` file and **drag Unshrimp into your Applications folder**.
3. Open **Unshrimp** from **Applications**.
4. **First-time security prompt (normal for free unsigned Mac apps):**
   - If macOS says *"Unshrimp cannot be opened because Apple cannot verify it"* (or *"unidentified developer"*):
   - Open **System Settings → Privacy & Security**, scroll down to the **Security** section, and click **`Open Anyway`** next to Unshrimp.
   - *(On newer macOS versions, if it says the app is "damaged" due to quarantine, open **Terminal** once and run: `xattr -cr /Applications/Unshrimp.app`, then open Unshrimp normally.)*
5. Unshrimp will appear in your **top menu bar** with your live break countdown!

---

### 🐧 Linux Installation

- **Ubuntu / Debian / Mint:** Download the `.deb` file and double-click it to open in Software Install (or run `sudo apt install ./Unshrimp_*.deb`).
- **Any Linux distro:** Download the `.AppImage`, right-click → **Properties → Permissions → Allow executing file as program**, then double-click to launch.

---

## ✨ Everyday Tips

- **Achievements, Real-World Recaps & Shareable Cards (4th Tab):** View your cumulative weekly, monthly, yearly, and all-time totals translated into global real-world comparisons (e.g., lifting compact cars or climbing the Eiffel Tower), earn **Weekly Rhythm** and **Full Spine Crown** badges without getting punished for off-days, and export offline **Square / Landscape / Portrait** PNG recap cards.
- **Built-in Update Notifications:** Unshrimp quietly checks GitHub Releases for newer editions and offers a 1-click download button matched to your computer (or check manually under **Settings → App Updates & Editions**).
- **4-Step Quick Setup Wizard:** On first launch, Unshrimp guides you through choosing your vibe (*Unhinged Shrimp* or *Polite HR*), break & snooze lengths, workout style, popup corner, and always-visible mini timer pill. You can re-run it anytime under **Settings → Run Wizard**.
- **Strength or Mobility & Stretch — plus Custom Weekly Schedules:** Open **Presets & Library** to choose between **Strength & Resistance** packs or gentle **Mobility & Stretch** packs (*Desk Mobility & Stretch*, *Neck, Shoulders & Wrists Relief*), pick a recommended weekly rotation, or customize every weekday (**Mon–Sun**) individually.
- **Mini Floating Timer Pill:** Keep your live countdown, progress ring, and daily `%` always visible on screen (especially handy on Windows). Drag it anywhere, or hide/show it anytime in **Settings** or the system tray menu.
- **Runs silently in the background:** When you click the **X** button to close the main window, Unshrimp stays running in your menu bar / system tray and remembers your timer across restarts.
- **Auto-starts when you log in:** Enabled automatically on install (and starts quietly in the tray without popping open the full window). Toggle anytime under **Settings → Launch at Login**.
- **Screen-sharing at work?** Tap **Boss Mode** in the top bar to switch instantly to **Polite HR Mode** with completely serious copy.
- **Built-in form guides:** Every exercise includes quick posture cues and a YouTube tutorial link right inside the break popup, weekly planner, and goal cards.

---

<details>
<summary><strong>🛠️ For Developers: Build from Source</strong></summary>

### Prerequisites
- **Node.js 20+** and **npm**
- **Rust toolchain** ([rustup.rs](https://rustup.rs))
- Platform-specific Tauri v2 dependencies:
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
  - **Windows:** Microsoft C++ Build Tools + WebView2 (preinstalled on Windows 10/11)
  - **Linux (Ubuntu/Debian):**
    ```bash
    sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev patchelf libxss-dev
    ```

### Run & Package
```bash
git clone https://github.com/yc-chin/unshrimp.git
cd unshrimp
npm install
npm run tauri dev    # Run live desktop app + system tray
npm run tauri build  # Build native installer in src-tauri/target/release/bundle/
```

</details>
