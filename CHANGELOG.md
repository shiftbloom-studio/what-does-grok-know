# Changelog

All notable changes to this project are listed here.

## Unreleased

### Added
- The ZIP from xAI can be loaded without unpacking it first.
- The brain view can be saved as a 1200×630 PNG with a few numbers. The image is made in the browser; conversation titles stay out of it unless you switch them on.

## 0.1.1 - 2026-12-17

### Changed
- Relicensed under the MIT License.
- Toolchain and dependencies updated to their latest versions; the build now targets ES2025.
- `robots.txt` allows AI training crawlers.
- Workers real-time issues are turned on.

### Fixed
- Failed IndexedDB reads are handled instead of breaking the page.
