<div align="center">

# ⚡ Task & Habit Tracker

**Period-based tasks, shared daily routines & long-term habit analytics — built for speed.**

![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_5-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_5-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase_10-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)

![PWA](https://img.shields.io/badge/PWA-Installable-7C3AED?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E0%B9%84%E0%B8%97%E0%B8%A2-EC4899?style=flat-square)
![Themes](https://img.shields.io/badge/Themes-Light%2FDark%20%C3%97%20Solid%2FGradient-581C87?style=flat-square)
![Backup](https://img.shields.io/badge/Backup-JSON_v2.5-10B981?style=flat-square)

[Features](#-at-a-glance) · [Shortcuts](#%EF%B8%8F-shortcuts--legend) · [Quick Start](#-quick-start) · [Architecture](#-project-architecture)

</div>

---

## ✨ At a Glance

| 📋 Task Hub | 🔄 Daily Habits |
| :--- | :--- |
| • **Period & Category** workspaces (12 colors + custom picker)<br>• **Deadline Calendar** (Month / 7-Day Week, drag to Move/Copy)<br>• **Subtask Deadlines** that auto-bubble parent priority<br>• **Multi-Chip Link Attachments** (`+N` on desktop, compact pill on mobile)<br>• **List / Table** views & sticky 7-day Focus sidebar | • **Split Checklist + Live `NOW` Timeline** with 7-day strip<br>• **Shared Lifetime Habits** with per-routine schedules & targets<br>• **Library Reuse** (`Create New \| From Library`) & 1-click **Merge Duplicates**<br>• **Quantitative Goals** (`3/5 pages`) with daily target snapshots<br>• **Weekly Timetable** export to crisp **PNG / SVG** |

| 📊 Bento Analytics | 🎨 Experience & Performance |
| :--- | :--- |
| • **Dual-Mode (`Habits \| Tasks`)** with Dirty-Flag zero-waste sync<br>• **Interactive Charts** (14d Momentum, 90d Weekday Rhythm, 7d Load & Deadline Health)<br>• **Cross-Filter & Spotlight Jump** (tap Category → Radar, tap Spotlight → Habit card)<br>• **60fps Editable Heatmaps** (`Completed`, `Partial`, `Off`, `Missed`)<br>• **FLIP Full Heatmap** expansion in independent 2-col masonry | • **4-Theme Engine** (`Light \| Dark` × `Solid \| Gradient`) + View Transitions<br>• **EN / ไทย Localization** & 11 Thai-tuned fonts (Weight + Spacing)<br>• **Avatar Studio** (3 inline-SVG packs + Shuffle + Upload)<br>• **Fluid Motion** (FLIP glide, `<SmoothCollapse>`, sliding pills, modal exit)<br>• **4 Web Audio Themes**, **PWA** & **JSON Backup v2.5** (Replace / Merge) |

> [!TIP]
> **Mobile-First 2-Line Cards**: On mobile & Calendar, tasks and habits stay neatly aligned to 2 lines — tap any title to smoothly expand full text, labelled notes, and multi-link attachments.

---

### ⌨️ Shortcuts & Legend

<details>
<summary><b>Click to view Keyboard Shortcuts & Calendar Status Colors</b></summary>

<br>

| Context | Shortcut | Action |
| :--- | :--- | :--- |
| **Global (Desktop)** | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Switch `Tasks` · `Daily Habits` · `Analytics` |
| **Calendar** | <kbd>←</kbd> <kbd>→</kbd> or <kbd>Shift</kbd> + Scroll | Previous / Next Month or Week |
| **Calendar** | <kbd>T</kbd> / <kbd>M</kbd> / <kbd>W</kbd> | Jump to Today · Month View · Week View |
| **Modals** | <kbd>Esc</kbd> | Cancel edit or close active dialog |

**Calendar Status**: `🔴 Overdue` · `🟡 Due Today` · `🟣 Upcoming` · `🟢 All Done` · `↳ Dashed Subtask`

</details>

---

## 🛠️ Tech Stack

`React 18` · `TypeScript 5` · `Vite 5` · `Tailwind CSS 3` · `Firebase Auth & Firestore` · `lucide-react` · `date-fns` · `html-to-image`

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** v18+
- A **Firebase** project with **Authentication** (Email/Password & Google) and **Cloud Firestore** enabled

### 2. Installation
```bash
git clone https://github.com/SuvijakDow/task-and-habit-tracker.git
cd task_and_habit_tracker
npm install
```

### 3. Environment Variables
Create `.env.local` in the project root:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 4. Firestore Security Rules
Configure your Firestore Security Rules in Firebase Console:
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

### 5. Scripts
```bash
npm run dev         # Start local Vite dev server
npm run type-check  # Run TypeScript type checking (tsc --noEmit)
npm run build       # Type-check and build production bundle
npm run preview     # Preview production build locally
```

---

## 📁 Project Architecture

The codebase is organized cleanly by domain and architectural layer—separating UI components, pure domain utilities, constants, and Firebase service modules:

```
public/
├── manifest.webmanifest                # Standalone PWA manifest (iPad Safari & Android Chrome)
├── sw.js                               # Lightweight network-first service worker (production)
└── icons/                              # Real PNG icons (192x192, 512x512, maskable, apple-touch-icon)

src/
├── config/
│   └── firebase.ts                     # Firebase app, Auth & Firestore initialization
├── constants/
│   ├── avatars.ts                      # 3 curated pastel avatar packs (inline SVG Mascots, Characters, Minimal Art)
│   ├── calendar.ts                     # Weekday labels & harmonious Thai day-of-week palette
│   ├── colors.ts                       # Shared hex regex & pastel palettes for categories/habits
│   └── defaults.ts                     # Default category/preset names & weekday constants
├── context/
│   ├── AuthContext.tsx                 # Firebase Auth state & user profile synchronization
│   ├── DataRefreshContext.tsx          # Cross-page refresh coordination
│   └── LanguageContext.tsx             # Reactive Thai/English language provider & useLanguage() hook
├── hooks/
│   └── useModalTransition.ts           # Zero-flicker modal mount/unmount & smooth enter/exit lifecycle hook
├── i18n/
│   ├── types.ts                        # Strongly-typed translation dictionary schema
│   ├── en.ts / th.ts                   # English & natural Thai UI dictionaries
│   └── index.ts                        # Language persistence & localized AD-year date formatters
├── types/
│   └── index.ts                        # Shared domain interfaces (Task, DailyHabit, Category, etc.)
├── utils/
│   ├── audio.ts                        # Singleton Web Audio engine, 4 sound themes & semantic UI sounds
│   ├── categoryUtils.ts                # O(1) category map builder, display resolver & error mapping
│   ├── colorUtils.ts                   # Shared hex validation, rgba conversion & contrast helpers
│   ├── dateUtils.ts                    # Local date coercion, formatting & deadline status helpers
│   ├── flipAnimation.ts                # Zero-distortion Web Animations FLIP layout & list-glide engine
│   ├── fontUtils.ts                    # Curated Thai/English font registry (incl. IBM Plex Sans Thai) & Weight/Spacing controls
│   ├── gradientUtils.ts                # 2-axis Light/Dark × Solid/Gradient theme engine, View Transitions & PWA theme-color sync
│   ├── habitSchedule.ts                # Pure habit time-slot, schedule formatting & sorting helpers
│   ├── habitStats.ts                   # Pure streak, best streak, consistency, 14d momentum & weekday rhythm math
│   ├── taskStats.ts                    # Pure task completion, deadline health, category & 7-day workload analytics
│   └── taskUtils.ts                    # Effective deadline sorting, subtask sorting & task filtering
├── services/
│   ├── accountService.ts               # Module resets & full Firestore user data cleanup
│   ├── authService.ts                  # Email/Password, Google Auth & re-authentication
│   ├── backupService.ts                # JSON backup export & Replace/Merge import engine
│   ├── categoryService.ts              # Category CRUD & safe task reassignment
│   ├── habitService.ts                 # Daily habit CRUD, completion & quantitative progress logs
│   ├── habitSetService.ts              # Routine preset (HabitSet) CRUD & deduplication
│   ├── taskPresetService.ts            # Task period (TaskPreset) CRUD & deduplication
│   ├── taskService.ts                  # Task CRUD, subtask normalization & date-aware duplication
│   └── userService.ts                  # User profile CRUD & avatar upload/normalization
├── components/
│   ├── ui/                             # Shared primitives (SmoothCollapse, ConfirmDialog, Toast, ClickSparkEffect, GlobalSoundEffects, TimePickerInput)
│   ├── tasks/                          # TaskItem, TasksTable, TasksFilterBar, TaskDeadlineFocusSidebar, TaskSmartChip, LinkChipsEditor, SubtaskDateControl
│   │   └── calendar/                   # TaskCalendarModal, CalendarMonthView, CalendarDayInspector, CalendarWeekView, CalendarMonthYearPicker, CalendarDragOverlay, useCalendarDrag, useCalendarSwipe
│   ├── habits/                         # HabitCard, HabitFormModal, HabitsTable, HabitTimeline, ContributionHeatmap, RoutineSelectorDropdown
│   ├── analytics/                      # HabitsOverviewBento, HabitAnalyticsCard, TasksAnalyticsView
│   ├── settings/                       # SettingsModal, ProfileSection, AppearanceSoundSection, DataDangerZoneTab, ImportBackupDialog, DeleteAccountDialog
│   └── modals/                         # CategoriesModal, TaskFormModal, ManageTaskPresetsModal, ManageHabitSetsModal, WeeklyScheduleModal, EditHabitHistoryModal
├── pages/
│   ├── AuthPage.tsx                    # 4-theme adaptive split-panel login with stylized TaskTracker brand, EN/ไทย toggle & first-visit defaults
│   ├── MainPage.tsx                    # Unified Sticky Top Bar, Mobile Floating Dock & lazy-loaded tab router
│   ├── TasksPage.tsx                   # Task Hub Split Focus orchestrator with progressive rendering
│   ├── HabitsPage.tsx                  # Daily Habits Split Workspace (Checklist, Sticky Timeline & Table)
│   └── AnalyticsPage.tsx               # Dual-Mode (Habits & Tasks) Bento Analytics orchestrator
├── App.tsx
├── main.tsx
└── index.css                           # 4-theme color tokens, Glassmorphism, strict Solid overrides & View Transition rules
```

---

## 📄 License

Distributed under the [MIT License](LICENSE).
