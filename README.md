<div align="center">

# ⚡ Task & Habit Tracker

**Period-based tasks, shared daily routines & bento analytics — built for speed.**

![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_5-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_5-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase_10-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)

![PWA](https://img.shields.io/badge/PWA-Installable-7C3AED?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E0%B9%84%E0%B8%97%E0%B8%A2-EC4899?style=flat-square)
![Themes](https://img.shields.io/badge/Themes-Light%2FDark%20%C3%97%20Solid%2FGradient-581C87?style=flat-square)
![Backup](https://img.shields.io/badge/Backup-JSON_v2.5-10B981?style=flat-square)

[Features](#-at-a-glance) · [Shortcuts](#%EF%B8%8F-shortcuts--legend) · [Quick Start](#-quick-start) · [Architecture](#-architecture)

</div>

---

## ✨ At a Glance

| 📋 Task Hub | 🔄 Daily Habits |
| :--- | :--- |
| • **Periods & Categories** (1-row color picker, `↑/↓` reorder, live card preview)<br>• **Deadline Calendar** (Month / Week, drag to Move or Copy)<br>• **Subtask Deadlines** that auto-bubble parent urgency<br>• **Multi-Chip Links** (`↑/↓` reorder, `+N` desktop, compact mobile pill)<br>• **List / Table** views & sticky 7-day Focus sidebar | • **Split Checklist + Live `NOW` Timeline** with 7-day strip<br>• **Shared Lifetime Habits** across Routines (`↑/↓` reorder)<br>• **Library Reuse** & 1-click **Merge Duplicates**<br>• **Quantitative Goals** (`3/5 pages`) with daily target snapshots<br>• **Weekly Timetable** export to **PNG / SVG** |

| 📊 Bento Analytics | 🎨 Experience & Data |
| :--- | :--- |
| • **Dual-Mode (`Habits \| Tasks`)** with Dirty-Flag zero-waste sync<br>• **Interactive Charts** (14d Momentum, 90d Weekday, 7d Load & Deadlines)<br>• **Cross-Filter & Jump** (Category → Radar, Spotlight → Habit card)<br>• **60fps Editable Heatmaps** (`Completed`, `Partial`, `Off`, `Missed`)<br>• **FLIP Full Heatmap** expansion in 2-col masonry | • **4-Theme Engine** (`Light \| Dark` × `Solid \| Gradient`) + View Transitions<br>• **EN / ไทย UI**, 11 Thai-tuned fonts & **Mobile Bottom-Sheet Selects**<br>• **Avatar Studio** (3 inline-SVG packs + Shuffle + Upload)<br>• **Fluid Motion** (FLIP glide, `<SmoothCollapse>`, sliding pills)<br>• **4 Audio Themes**, **PWA** & **JSON Backup v2.5** (Replace / Merge) |

> [!TIP]
> **Mobile-First Ergonomics**: 2-line cards expand smoothly on tap, dropdowns open as bottom sheets on phones, and `↑/↓` controls let you arrange Periods, Routines, Subtasks & Smart Chips effortlessly.

---

### ⌨️ Shortcuts & Legend

<details>
<summary><b>Keyboard Shortcuts & Calendar Status Colors</b></summary>

<br>

| Context | Shortcut | Action |
| :--- | :--- | :--- |
| **Global** | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Switch `Tasks` · `Daily Habits` · `Analytics` |
| **Calendar** | <kbd>←</kbd> <kbd>→</kbd> / <kbd>Shift</kbd> + Scroll | Previous / Next Month or Week |
| **Calendar** | <kbd>T</kbd> · <kbd>M</kbd> · <kbd>W</kbd> | Today · Month View · Week View |
| **Modals** | <kbd>Esc</kbd> | Close active dialog or popover |

**Calendar Status**: `🔴 Overdue` · `🟡 Due Today` · `🟣 Upcoming` · `🟢 All Done` · `↳ Dashed Subtask`

</details>

---

## 🚀 Quick Start

> **Requires**: `Node.js 18+` and a Firebase project with **Auth** (Email/Google) + **Firestore**.

```bash
git clone https://github.com/SuvijakDow/task-and-habit-tracker.git
cd task_and_habit_tracker
npm install
npm run dev
```

<details>
<summary><b>Environment Variables (.env.local), Firestore Rules & Scripts</b></summary>

<br>

**1. `.env.local`**
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

**2. Firestore Rules**
```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

**3. Scripts**: `npm run dev` · `npm run type-check` · `npm run build` · `npm run preview`

</details>

---

## 📁 Architecture

`React 18` · `TypeScript 5` · `Vite 5` · `Tailwind CSS 3` · `Firebase 10` · `lucide-react` · `date-fns` · `html-to-image`

<details>
<summary><b>View Folder Structure</b></summary>

```text
public/              # PWA manifest, service worker & PNG icons
src/
├── config/          # Firebase Auth & Firestore initialization
├── constants/       # Avatars, Thai weekday palette, 12-color swatches & defaults
├── context/         # AuthContext, DataRefreshContext (Dirty-Flag), LanguageContext
├── hooks/           # useModalTransition (zero-flicker modal mount/exit)
├── i18n/            # EN / ไทย dictionaries & localized AD-year date formatters
├── types/           # Domain types, chip normalizers & creation/order sort helper
├── utils/           # Audio, FLIP motion, 4-theme engine, fonts, habit & task stats
├── services/        # Firestore CRUD (tasks, habits, presets, sets, categories, backup v2.5)
├── components/
│   ├── ui/          # CustomSelect, SmoothCollapse, ConfirmDialog, Toast, ClickSparkEffect
│   ├── tasks/       # TaskItem, TasksTable, LinkChipsEditor, SubtaskDateControl & calendar/
│   ├── habits/      # HabitCard, HabitFormModal, HabitTimeline, ContributionHeatmap
│   ├── analytics/   # HabitsOverviewBento, HabitAnalyticsCard, TasksAnalyticsView
│   ├── settings/    # SettingsModal, AppearanceSoundSection, ProfileSection, DataDangerZoneTab
│   └── modals/      # TaskFormModal, CategoriesModal, ManageTaskPresets/HabitSets, WeeklySchedule
└── pages/           # AuthPage, MainPage, TasksPage, HabitsPage, AnalyticsPage
```

</details>

---

<div align="center">
  <sub>MIT License · Built with React, TypeScript & Firebase</sub>
</div>
