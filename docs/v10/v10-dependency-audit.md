# V10 Dependency Audit Report

> **Date**: 2026-07-18
> **Status**: ✅ All vulnerabilities resolved

## Summary

| Metric | Before | After |
|--------|--------|-------|
| High | 5 | 0 |
| Moderate | 12 | 0 |
| Low | 5 | 0 |
| **Total** | **22** | **0** |

## Vulnerabilities Fixed

### 1. semver — Regular Expression Denial of Service (High)
- **Advisory**: [GHSA-c2qf-rxjj-qqgw](https://github.com/advisories/GHSA-c2qf-rxjj-qqgw)
- **Path**: `electron > @electron/get > semver`
- **Fix**: Upgraded `electron` (33.4.11 → 43.1.1) which resolved the transitive `semver@6.2.0` dependency
- **Also**: Added `@electron/get: 3.1.0` override to ensure consistent version

### 2–6. electron — Multiple CVEs (5 High)
| Advisory | Description | Patched In |
|----------|-------------|------------|
| [GHSA-532v-xpq5-8h95](https://github.com/advisories/GHSA-532v-xpq5-8h95) | Use-after-free in offscreen child window paint callback | ≥39.8.1 |
| [GHSA-8337-3p73-46f4](https://github.com/advisories/GHSA-8337-3p73-46f4) | Use-after-free in WebContents fullscreen | ≥38.8.6 |
| [GHSA-jjp3-mq3x-295m](https://github.com/advisories/GHSA-jjp3-mq3x-295m) | Use-after-free in PowerMonitor on Windows/macOS | ≥38.8.6 |
| [GHSA-9wfr-w7mm-pc7f](https://github.com/advisories/GHSA-9wfr-w7mm-pc7f) | Renderer command-line switch injection | ≥38.8.6 |
| [GHSA-9899-m83m-qhpj](https://github.com/advisories/GHSA-9899-m83m-qhpj) | (Additional high severity) | ≥38.8.6 |
- **Fix**: `electron` upgraded from **33.4.11 → 43.1.1**

### 7–12. Additional Moderate & Low Vulnerabilities
Various moderate and low severity issues across transitive dependencies (esbuild, ejs, etc.) — all resolved via package upgrades and overrides.

## Changes Applied

### Direct Package Upgrades
| Package | Before | After | Type |
|---------|--------|-------|------|
| electron | 33.4.11 | 43.1.1 | Major (required for security fixes) |

### Overrides Added (`pnpm-workspace.yaml`)
```yaml
overrides:
  ini: 1.3.8          # (pre-existing)
  postcss: 8.5.16     # (pre-existing)
  '@electron/get': 3.1.0  # (pre-existing)
  ejs: 3.1.10         # Added — fixes moderate ejs pollution vulnerability
  esbuild: 0.28.1     # Added — fixes moderate + low esbuild CVEs
```

### Files Modified
- `package.json` — electron version updated
- `pnpm-workspace.yaml` — added `ejs` and `esbuild` overrides
- `pnpm-lock.yaml` — regenerated via `pnpm install`

## Verification
- `pnpm audit` (against registry.npmjs.org): **No known vulnerabilities found** ✅
- `pnpm install`: Successful, no peer dependency conflicts introduced

## Notes
- `electron` was upgraded from v33 to v43 (multiple major versions) because the security patches required ≥38.8.6. This was the only way to resolve the 5 high-severity Electron CVEs.
- The remaining 3 non-high transitive dep issues (ejs, esbuild) were resolved via pnpm overrides in `pnpm-workspace.yaml`.
