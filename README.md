# Task & Habit Tracker ⚡

A fast, modular productivity web application for managing period-based tasks, daily routines, and long-term habit analytics—engineered with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Firebase**.

![React](https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.3-38B2AC?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-10.7-FFCA28?logo=firebase&logoColor=black)

---

## ✨ Key Features

| Module | Highlights |
| :--- | :--- |
| 📋 **Task Hub** | Period-based tasks, subtask deadlines, interactive **Deadline Calendar**, sticky 7-day focus radar, **Multi-Chip Link Attachments** |
| 🔄 **Daily Habits** | Split Checklist + live **`NOW` Timeline**, shared lifetime habits with **per-routine schedules**, weekly timetable export |
| 📊 **Analytics** | Dual-mode (`Habits \| Tasks`) Bento dashboard, 14-day momentum, weekday rhythm, editable **Contribution Heatmaps** |
| 🎨 **Experience** | **4-Theme System (`Light \| Dark` × `Solid \| Gradient`)**, **Thai / English (`EN \| ไทย`)**, Thai-tuned typography, 4 sound themes, **PWA**, JSON Backup v2.5 |

---

### 📋 Task Hub & Deadline Calendar
- 🗓️ **Interactive Deadline Calendar** — Switch between **Month** & **7-Day Week** boards with clean 2-line tap-to-expand task cards, hold-and-drag tasks/subtasks across dates to **Move** or **Duplicate**, jump years in 2 taps, and navigate smoothly via touch swipe, 2-finger trackpad swipe, `Shift + Scroll`, or arrow keys.
- 🎯 **Split Focus Workspace** — Desktop `8:4` split pairs your task list with a sticky **Deadline Focus** sidebar (7-day mini-radar, Up Next checklist, and category filter cloud).
- 🪜 **Smart Subtask Deadlines** — Per-subtask due dates auto-bubble parent tasks by earliest deadline and deduplicate cleanly on the calendar.
- 🔗 **Smart Task Creation & Multi-Link Attachments** — Streamlined Hero-header task form with **Quick Date** shortcuts (`Today`, `Tomorrow`, `+7d`), collapsible **Multi-Chip Link Attachments** (`LinkChipsEditor` with platform auto-detect; Desktop shows primary chip + `+N`, Mobile/Calendar collapses to a compact counter pill), custom-color **Category Manager** with safe task reassignment, period presets, star pinning, and **List / Table** views.

### 🔄 Daily Habits & Routines
- ⏱️ **Live Split Timeline** — Checklist beside a sticky glassmorphic timeline with a live **`NOW`** line, 7-day strip, `Now` / `Next` status badges, and direct check-off.
- 🔁 **Shared Habits, Independent Routine Schedules** — Reuse one habit across semesters/breaks to keep **continuous streaks & heatmaps**, while customizing days, time slots, and quantitative targets per routine (`routineConfigs` + `dailyTargets`).
- 📚 **Library Reuse & Duplicate Merge** — Pull existing habits via `Create New | From Library`, copy routines on create, safely **Remove from Routine** without losing history, or **Merge Duplicates** in one click.
- 🖼️ **Weekly Timetable Export** — Full 7-day visual grid with crisp **PNG / SVG** export.

### 📊 Dual-Mode Analytics (Bento Dashboard)
- 🔀 **Habits & Tasks in One View** — Switch seamlessly between **Habits Analytics** (14-day momentum, 90-day weekday rhythm, Today's Pace, Top Performer / Needs Focus) and **Tasks Analytics** (completion mastery, deadline health, 7-day workload, priority radar).
- 🧩 **Independent 2-Column Masonry & FLIP Full Heatmaps** — Cards stack cleanly with zero gaps; **Full Heatmap** expands full-width in place via zero-distortion Web Animations **FLIP**, with a floating **`Collapse Heatmaps`** pill when 2+ are open.
- ✏️ **Editable History** — GitHub-style contribution heatmap with clickable past cells (`Completed`, `Partial`, `Not Scheduled`, `Missed`) and instant optimistic updates.

### 🎨 Customization, Audio & PWA
- 🎨 **4-Theme Color System (`Light / Dark` × `Gradient On / Off`)** — Unified brand purple identity (deep violet header/hero over soft lavender-pink `#E6D7F5` canvas in Light mode; sleek Linear-style muted slate-violet `#1C192B` / `#241F36` / `#2A2440` layers + dark mobile dock in Dark mode), strict flat **Solid Mode**, and **GPU View Transitions** for butter-smooth theme switching.
- 🐾 **Cute Minimal Profile & Avatar Studio** — Unified profile card with 3 curated pastel avatar packs (inline-SVG *Cute Mascots*, *Characters*, *Minimal Art*), one-tap **Shuffle**, Google photo switcher, and custom image upload.
- 🌐 **Thai / English Localization (`EN / ไทย`)** — Instant live-preview language switching in Settings (plus quick toggle on the login screen), natural Thai + loanword phrasing, AD-year dates, and cloud sync across devices.
- 🧭 **Unified Sticky Navbar & Floating Mobile Dock** — Single-bar Desktop header with `1`/`2`/`3` tab shortcuts, mobile profile + email header, and a theme-matched floating dock on Mobile/iPad.
- 🔤 **Thai-Optimized Typography & Live Preview** — 11 curated Thai/English fonts (incl. *IBM Plex Sans Thai*, *Bai Jamjuree*, *Prompt*, *Kanit*) with **Font Weight** & **Letter Spacing** tuning, non-interactive live mini-app preview, and one-click Reset to defaults.
- ✨ **Fluid Motion & Mobile-First Polish** — Zero-distortion **FLIP** animations (Full Heatmap expansion & optimistic task/habit list glide), **CSS Grid `<SmoothCollapse>`** accordions, GPU **sliding pill** indicators across tabs, tactile spring-pop checks/stars, smooth modal enter/exit (`useModalTransition`), and ultra-clean 2-line mobile cards with tap-to-expand notes/links & icon-only Smart Chips.
- 🔊 **Tactile Sound Engine** — 4 Web Audio themes (*Soft Bubble*, *Crisp Minimal*, *Playful Chime*, *Muted*) with volume slider and GPU click-spark effects.
- 📱 **Installable PWA & JSON Backup v2.5** — Fullscreen standalone PWA for iPadOS/iOS & Android, plus mobile-safe JSON **Export / Replace / Merge** backups covering all tasks, routines, habits, and Settings (profile, language, typography, 4-theme state & audio).

<details>
<summary>⌨️ <b>Keyboard Shortcuts & Calendar Color Guide</b></summary>

- **Global Navigation (Desktop)**: `1` Tasks · `2` Daily Habits · `3` Analytics
- **Deadline Calendar**: `←` / `→` Previous / Next · `T` Today · `M` Month View · `W` Week View · `Shift + Scroll` Flip Month/Week
- **Calendar Status Colors**: 🔴 Overdue · 🟡 Due Today · 🟣 Upcoming · 🟢 All Done · `↳` Dashed Subtask

</details>

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript 5, Vite 5
- **Styling**: Tailwind CSS 3, 2-Axis Light/Dark Theme Tokens, Glassmorphism & Strict Solid Mode CSS
- **Backend & Database**: Firebase v10 (Authentication, Cloud Firestore)
- **Utilities**: `lucide-react`, `date-fns`, `html-to-image`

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
