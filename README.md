# CheeseFork English

A Manifest V3 browser extension for **Chrome** and **Edge** that provides full English and Left-to-Right (LTR) localization for both [CheeseFork](https://cheesefork.cf/) (`cheesefork.cf`) and [Technion Exam Scans](https://scans.cheesefork.cf/) (`scans.cheesefork.cf`), while preserving 100% of native features (Google login sync, shared schedules, conflict detection, prerequisite filters, iCalendar export, grade histograms, student reviews, and exam scans upload/editing).

## Features

- **Full LTR Layout**: Redirects Bootstrap RTL, Intro.js RTL, FullCalendar Hebrew locale, and FirebaseUI Hebrew/RTL assets before page scripts execute, with custom LTR stylesheet overrides (including dark mode and print support).
- **Official Technion SAP English Catalog**: Pre-bundles official English course titles, syllabi, faculties, study frameworks, and responsible lecturers fetched directly from Technion's SAP OData API (`sap-language=EN`), plus offline-translated gap-fills for course notes, campus buildings, sports/PE types, and instructors.
- **English & Hebrew Dual Search**: Search courses in English (e.g., `Systems Programming`, `Calculus`), by course number, or in Hebrew.
- **Free Live Student Review Translation**: Translates Hebrew student reviews (`courseFeedback`) on demand using a free multi-provider fallback chain (Google Translate `gtx` → Google `dict-chrome-ex` → MyMemory) with local IndexedDB caching and a `[Show original]` toggle per review. No paid API keys required.
- **Safe Non-Mutating Architecture**: Keeps CheeseFork's internal Hebrew JSON keys, lesson IDs, and saved Firestore structures intact so cloud schedule sync and sharing stay 100% compatible with the unmodified site.

---

## Installation (Chrome & Edge — Developer Mode)

1. Clone this repository or download the `cheesefork-english-chrome-edge.zip` artifact from [GitHub Actions / Releases](https://github.com/Chen017/cheesefork-english) and extract it (or run `npm run build` locally to generate `dist/`).
2. Open your browser's Extensions page:
   - **Chrome**: navigate to `chrome://extensions`
   - **Edge**: navigate to `edge://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the `dist/` folder inside this project.
5. Visit [https://cheesefork.cf/](https://cheesefork.cf/).

---

## 中文快速安装说明

1. 下载并解压项目，或进入项目根目录运行 `npm run build` 生成 `dist/` 文件夹（已预构建可直接加载）。
2. 打开浏览器扩展管理页：
   - **Chrome**: 地址栏输入 `chrome://extensions`
   - **Edge**: 地址栏输入 `edge://extensions`
3. 打开右上角/左侧的 **开发者模式（Developer mode）**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本项目中的 `dist` 文件夹。
5. 打开或刷新 [https://cheesefork.cf/](https://cheesefork.cf/) 即可使用全英文界面与英文课程搜索/介绍。

---

## Updating Course Data & Building Locally

```bash
# Install Python dependency for the SAP English fetcher
pip install -r scripts/requirements.txt

# Fetch & bundle English course data for recent Technion semesters
python scripts/fetch_english_courses.py --semesters 2026-200,2025-202,2025-201,2025-200

# Build unpacked extension into dist/
npm run build

# Run unit tests
npm test
```

## GitHub Actions Automation

- **`.github/workflows/update-courses.yml`**: Runs weekly (and manually via `workflow_dispatch`) to pull the latest Technion SAP English course data and commit updated bundles to `extension/data/`.
- **`.github/workflows/build-extension.yml`**: Runs on pushes/PRs/tags to build `dist/`, run `npm test`, and upload the ready-to-load extension zip artifact.
