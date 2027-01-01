import type { UpdateInfo } from "../types";

const GITHUB_LATEST_RELEASE_API =
  "https://api.github.com/repos/yc-chin/unshrimp/releases/latest";
const FALLBACK_RELEASES_URL =
  "https://github.com/yc-chin/unshrimp/releases/latest";
const LAST_CHECK_STORAGE_KEY = "unshrimp:lastUpdateCheckTs";
const CACHED_UPDATE_STORAGE_KEY = "unshrimp:cachedUpdateInfo";
const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface GitHubAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubLatestRelease {
  tag_name: string;
  html_url: string;
  published_at?: string;
  body?: string;
  assets?: GitHubAsset[];
}

export function normalizeVersion(v: string): string {
  return v.trim().replace(/^v/i, "").split("-")[0] ?? "0.0.0";
}

export function compareSemver(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b)
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function getPlatformMeta(os: string, arch: string): {
  label: string;
  matchers: Array<(name: string) => boolean>;
} {
  const lowerOs = os.toLowerCase();
  const lowerArch = arch.toLowerCase();

  if (lowerOs === "windows") {
    return {
      label: "Windows Installer (.exe)",
      matchers: [
        (n) => n.endsWith("x64-setup.exe"),
        (n) => n.endsWith(".exe"),
        (n) => n.endsWith(".msi"),
      ],
    };
  }
  if (lowerOs === "macos") {
    const isArm = lowerArch.includes("aarch64") || lowerArch.includes("arm");
    return {
      label: isArm ? "Mac Installer (Apple Silicon)" : "Mac Installer (Intel)",
      matchers: isArm
        ? [(n) => n.endsWith("aarch64.dmg"), (n) => n.endsWith(".dmg")]
        : [(n) => n.endsWith("x64.dmg"), (n) => n.endsWith(".dmg")],
    };
  }
  return {
    label: "Linux Package (.deb / AppImage)",
    matchers: [
      (n) => n.endsWith("amd64.deb"),
      (n) => n.endsWith(".AppImage"),
      (n) => n.endsWith(".deb"),
    ],
  };
}

function extractHighlights(body: string | undefined): string[] {
  if (!body) return [];
  const lines = body.split(/\r?\n/);
  const bullets: string[] = [];
  let inWhatsNew = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (/^#{1,4}\s*what'?s\s+new/i.test(line)) {
      inWhatsNew = true;
      continue;
    }
    if (inWhatsNew && /^#{1,4}\s+/.test(line)) {
      break;
    }
    if (inWhatsNew && /^[-*]\s+/.test(line)) {
      const cleaned = line
        .replace(/^[-*]\s+/, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .trim();
      if (cleaned) bullets.push(cleaned);
    }
  }
  return bullets.slice(0, 4);
}

export function loadCachedUpdateInfo(currentVersion: string): UpdateInfo | null {
  try {
    const raw = localStorage.getItem(CACHED_UPDATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateInfo;
    const hasUpdate = compareSemver(parsed.latestVersion, currentVersion) > 0;
    return { ...parsed, currentVersion, hasUpdate };
  } catch {
    return null;
  }
}

export function shouldRunAutoUpdateCheck(): boolean {
  try {
    const last = parseInt(localStorage.getItem(LAST_CHECK_STORAGE_KEY) ?? "0", 10);
    return !last || Date.now() - last >= AUTO_CHECK_INTERVAL_MS;
  } catch {
    return true;
  }
}

export async function checkForLatestEdition(params: {
  currentVersion: string;
  platformOs: string;
  platformArch: string;
}): Promise<UpdateInfo> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: {
        Accept: "application/vnd.github+json",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`GitHub returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as GitHubLatestRelease;
    const latestVersion = normalizeVersion(data.tag_name ?? params.currentVersion);
    const hasUpdate = compareSemver(latestVersion, params.currentVersion) > 0;

    const platform = getPlatformMeta(params.platformOs, params.platformArch);
    const assets = data.assets ?? [];
    let matchedAsset: GitHubAsset | null = null;
    for (const matcher of platform.matchers) {
      const found = assets.find((a) => matcher(a.name));
      if (found) {
        matchedAsset = found;
        break;
      }
    }

    const info: UpdateInfo = {
      currentVersion: normalizeVersion(params.currentVersion),
      latestVersion,
      hasUpdate,
      releaseUrl: data.html_url || FALLBACK_RELEASES_URL,
      downloadUrl: matchedAsset?.browser_download_url || data.html_url || FALLBACK_RELEASES_URL,
      assetName: matchedAsset?.name ?? null,
      platformLabel: platform.label,
      publishedAt: data.published_at ?? null,
      highlights: extractHighlights(data.body),
    };

    try {
      localStorage.setItem(LAST_CHECK_STORAGE_KEY, String(Date.now()));
      localStorage.setItem(CACHED_UPDATE_STORAGE_KEY, JSON.stringify(info));
    } catch {
      // Ignore storage errors in restricted environments
    }

    return info;
  } finally {
    window.clearTimeout(timeout);
  }
}
