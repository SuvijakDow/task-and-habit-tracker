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

[Features](#-at-a-glance) · [Shortcuts](#%EF%B8%8F-shortcuts--legend) · [Quick Start](#-quick-start) · [Project Structure](#-project-structure)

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
> **Mobile-First Ergonomics & 60fps Perf**: 2-line cards expand smoothly on tap, dropdowns open as bottom sheets on phones, `↑/↓` controls arrange Categories/Periods/Routines/Subtasks/Chips, and mobile GPU mode skips real-time backdrop-blur, hidden desktop sidebars & off-screen paints (`content-visibility: auto`) while keeping zero-latency interactive audio & scroll-safe Lite tap sparks.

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

## 📁 Project Structure

`React 18` · `TypeScript 5` · `Vite 5` · `Tailwind CSS 3` · `Firebase 10` · `lucide-react` · `date-fns` · `html-to-image`

```text
public/
├── manifest.webmanifest                # Standalone PWA manifest
├── sw.js                               # Network-first service worker (production)
└── icons/                              # PNG icons (192x192, 512x512, maskable, apple-touch-icon)

src/
├── config/
│   └── firebase.ts                     # Firebase app, Auth & Firestore initialization
├── constants/
│   ├── avatars.ts                      # 3 pastel inline-SVG avatar packs
│   ├── calendar.ts                     # Weekday labels & Thai day-of-week color palette
│   ├── colors.ts                       # Hex regex & category/preset/habit color palettes
│   └── defaults.ts                     # Default category, preset & weekday constants
├── context/
│   ├── AuthContext.tsx                 # Firebase Auth & user profile state
│   ├── DataRefreshContext.tsx          # Cross-page sync with Analytics Dirty-Flag
│   └── LanguageContext.tsx             # Reactive EN / ไทย provider & useLanguage()
├── hooks/
│   ├── useIsDesktop.ts                 # Media-query hook to skip mounting hidden desktop panels
│   └── useModalTransition.ts           # Zero-flicker modal mount/unmount transitions
├── i18n/
│   ├── types.ts                        # Typed translation schema
│   ├── en.ts                           # English UI dictionary
│   ├── th.ts                           # Thai UI dictionary
│   └── index.ts                        # Language persistence & localized AD-year formatters
├── types/
│   └── index.ts                        # Domain models, chip normalizers & sortByCreationAndOrder
├── utils/
│   ├── audio.ts                        # Interactive low-latency Web Audio engine, DAC warm-up & 4 themes
│   ├── categoryUtils.ts                # O(1) category map, display resolver & error mapping
│   ├── colorUtils.ts                   # Hex validation, rgba & contrast helpers
│   ├── dateUtils.ts                    # Local date parsing, formatting & deadline status
│   ├── flipAnimation.ts                # Web Animations FLIP layout & list-glide engine
│   ├── fontUtils.ts                    # 11 Thai/EN fonts + weight & letter-spacing tuning
│   ├── gradientUtils.ts                # 4-theme (Light/Dark × Solid/Gradient) & View Transitions
│   ├── habitSchedule.ts                # Time-slot, routine config & schedule sorting helpers
│   ├── habitStats.ts                   # Streak, consistency, 14d momentum & 90d weekday math
│   ├── taskStats.ts                    # Task completion, deadline health, category & 7d load math
│   └── taskUtils.ts                    # Effective deadline sorting, subtask sorting & filters
├── services/
│   ├── accountService.ts               # Module resets & full Firestore user cleanup
│   ├── authService.ts                  # Email/Password, Google Auth & re-authentication
│   ├── backupService.ts                # JSON v2.5 export & Replace/Merge import engine
│   ├── categoryService.ts              # Category CRUD, reorder & safe task reassignment
│   ├── habitService.ts                 # Daily habit CRUD, completion, progress & duplicate merge
│   ├── habitSetService.ts              # Routine (HabitSet) CRUD, reorder & deduplication
│   ├── taskPresetService.ts            # Period (TaskPreset) CRUD, reorder & deduplication
│   ├── taskService.ts                  # Task CRUD, subtasks, linkChips & duplication
│   └── userService.ts                  # User profile CRUD & avatar upload/normalization
├── components/
│   ├── ui/
│   │   ├── ClickSparkEffect.tsx        # Full desktop click spark + scroll-safe Lite mobile/iPad tap spark
│   │   ├── ConfirmDialog.tsx           # Reusable confirmation dialog
│   │   ├── CustomSelect.tsx            # Portaled dropdown (Desktop) / bottom sheet (Mobile)
│   │   ├── GlobalSoundEffects.tsx      # Zero-latency capture/bubble sound & pointerdown DAC warm-up
│   │   ├── SmoothCollapse.tsx          # CSS Grid GPU-smooth accordion
│   │   ├── TimePickerInput.tsx         # 24-hour time slot selector
│   │   └── Toast.tsx                   # Floating toast notifications
│   ├── tasks/
│   │   ├── LinkChipsEditor.tsx         # Multi-link Smart Chips editor with ↑/↓ reorder
│   │   ├── SubtaskDateControl.tsx      # Inline subtask deadline picker
│   │   ├── TaskDeadlineFocusSidebar.tsx# Sticky 7-day deadline focus panel
│   │   ├── TaskItem.tsx                # 2-line tap-to-expand task card
│   │   ├── TasksFilterBar.tsx          # Search, category & deadline filter controls
│   │   ├── TaskSmartChip.tsx           # Smart icon-detected link chips & overflow popover
│   │   ├── TasksTable.tsx              # Paginated table view with inline subtasks
│   │   └── calendar/
│   │       ├── CalendarDayInspector.tsx# Selected-day task list panel
│   │       ├── CalendarDragOverlay.tsx # Floating drag ghost for Move/Copy
│   │       ├── CalendarMonthView.tsx   # Monthly deadline grid
│   │       ├── CalendarMonthYearPicker.tsx # Quick month/year jump popover
│   │       ├── CalendarWeekView.tsx    # 7-day responsive week view
│   │       ├── TaskCalendarModal.tsx   # Full Deadline Calendar modal
│   │       ├── calendarTypes.ts        # Shared calendar item & drag types
│   │       ├── useCalendarDrag.ts      # Pointer hold-and-drag Move/Copy hook
│   │       └── useCalendarSwipe.ts     # Touch/Shift-scroll navigation hook
│   ├── habits/
│   │   ├── ContributionHeatmap.tsx     # 60fps memoized editable contribution grid
│   │   ├── HabitCard.tsx               # Tap-to-expand habit card & quantitative progress bar
│   │   ├── HabitFormModal.tsx          # Add/Edit habit, Library picker & Routine grid
│   │   ├── HabitsTable.tsx             # Tabular habit view
│   │   ├── HabitTimeline.tsx           # Sticky live NOW daily schedule timeline
│   │   └── RoutineSelectorDropdown.tsx # Color-coded Routine switcher dropdown
│   ├── analytics/
│   │   ├── HabitAnalyticsCard.tsx      # Per-habit streak, ring, 7d strip & FLIP heatmap
│   │   ├── HabitsOverviewBento.tsx     # 14d trend, 90d weekday rhythm & spotlight cards
│   │   └── TasksAnalyticsView.tsx      # Completion donut, deadline health, 7d load & radar
│   ├── settings/
│   │   ├── AppearanceSoundSection.tsx  # Live preview, language, fonts, 4 themes & audio
│   │   ├── DataDangerZoneTab.tsx       # Export, Import, Reset & Delete controls
│   │   ├── DeleteAccountDialog.tsx     # Re-auth protected account deletion modal
│   │   ├── ImportBackupDialog.tsx      # Replace / Merge JSON backup uploader
│   │   ├── ProfileSection.tsx          # Display name, upload & 3-pack Avatar Studio
│   │   └── SettingsModal.tsx           # Tabbed settings shell with live preview & revert
│   └── modals/
│       ├── CategoriesModal.tsx         # Category CRUD, ↑/↓ reorder & true-to-life preview
│       ├── EditHabitHistoryModal.tsx   # Retroactive habit date status editor
│       ├── ManageHabitSetsModal.tsx    # Routine CRUD, ↑/↓ reorder & duplicate merge
│       ├── ManageTaskPresetsModal.tsx  # Period CRUD, ↑/↓ reorder & color swatches
│       ├── TaskFormModal.tsx           # Add/Edit task with CustomSelect, subtasks & chips
│       └── WeeklyScheduleModal.tsx     # Weekly habit timetable & PNG/SVG export
├── pages/
│   ├── AuthPage.tsx                    # 4-theme adaptive login/signup page
│   ├── MainPage.tsx                    # Top navbar, mobile dock & lazy tab router
│   ├── TasksPage.tsx                   # Task Hub workspace orchestrator
│   ├── HabitsPage.tsx                  # Daily Habits workspace orchestrator
│   └── AnalyticsPage.tsx               # Dual-Mode Analytics orchestrator
├── App.tsx
├── main.tsx
└── index.css                           # 4-theme tokens, glassmorphism, mobile GPU perf & motion keyframes
```

---

<div align="center">
  <sub>MIT License · Built with React, TypeScript & Firebase</sub>
</div>
