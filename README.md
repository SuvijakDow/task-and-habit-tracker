# Task & Habit Tracker ⚡

A fast, modular productivity web application for managing period-based tasks, daily routines, and long-term habit analytics—engineered with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Firebase**.

![React](https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.3-38B2AC?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-10.7-FFCA28?logo=firebase&logoColor=black)

---

## ✨ Key Features

### 📋 Task Management
- **Deadline Calendar Overview**: 🗓️ Interactive **Month View** & **7-Day Week Comparison Board** accessible directly from the Task Hub—inspect past and future deadlines for both main tasks and subtask milestones, jump between nearby deadlines (`±7 days`), toggle completion, edit, delete tasks/subtasks, or schedule new items on any date across Desktop, iPad, and Mobile.
  - **Drag to Move or Duplicate Across Dates**: Hold & drag any task or subtask from Month View chips, the Day Inspector, or Week View columns onto any other date (including adjacent-month trailing/leading cells) with a 60fps floating drag ghost, then pick **Move** or **Duplicate (`(Copy)`)** from a crisp drop popover—backed by instant optimistic UI updates and automatic subtask date shifting.
  - **Smooth Gesture & Desktop Navigation**: Swipe left/right with touch on mobile/iPad, 2-finger horizontal trackpad swipe (leaving vertical touchpad scrolling 100% natural), `Shift + Scroll`, mouse drag left/right, or keyboard shortcuts (`←`/`→`, `T` for Today, `M`/`W` for Month/Week) with GPU-accelerated directional slide transitions.
  - **Quick Month & Year Picker**: Click the calendar month label to open a 12-month and 12-year jump grid with deadline indicators for navigating distant dates in two taps, paired with a compact single-row desktop header and full-width mobile controls.
  - **Smart Adaptive Subtask Deduplication**: Tasks with dated subtask milestones display only their subtasks on the calendar (with undated siblings inheriting the parent deadline) to prevent double-counting, while pure checklist tasks without subtask dates remain a single clean parent card.
  - **Clear 1-to-1 Status Color Language**: **Red Aura** (Overdue), **Yellow Aura** (Due Today), **Purple** (Upcoming), **Green** (All Done), **Dashed Chip `↳`** (Subtask), paired with Thai day-of-week header colors (`Sun`–`Sat`).
- **Desktop Split Focus & Sticky Deadline Sidebar**: On Desktop (`lg+`) List View, tasks sit beside a sticky **Deadline Focus** sidebar featuring an interactive **7-Day Mini-Radar** (colored with the Thai day-of-week palette, clickable per-day preview + quick `+ Add`), an **Up Next & Urgent** live checklist, a **Pending by Category** quick-filter cloud, and a 1-click shortcut to open the full Deadline Calendar.
- **4-KPI Hero Progress & Streamlined Borderless Control Bar**: Hero banner displays **Pending | Done | Overdue | Progress %** with an embedded progress bar and **All Caught Up!** celebration pill, paired with an airy borderless Control Bar—1–2 compact rows on Desktop (`List | Table`, Period selector with `Manage Periods` embedded in the dropdown footer, color-dotted Category dropdown, inline Search, and Quick Filter Pills for `All` / `Overdue` / `Today` / `7 Days` / `Starred ★`) and a slim 2-row Mobile bar with a collapsible **`Filter (N)`** drawer synced across **List** and **Table** views.
- **Compact Category-Accented Task Cards**: Crisp cards with left category color bars, **Smart Deadline Pills** (`📅 21 Nov · 1d left` / `Due today`, with calm non-alarming badges once completed), inline Star pinning, Link Smart Chips, and expandable subtask progress checklists.
- **Subtask Checklists & Individual Deadlines**: 📅 Actionable checklists with live progress bars, auto-sync completion, per-subtask due dates (editable inline and in modals), chronological sorting, and a **"Next Up" subtask indicator** on task cards.
- **Smart Effective Deadline Prioritization**: 🚀 Parent tasks automatically bubble up based on the earliest deadline among the main task and its incomplete subtasks, keeping urgent milestones visible.
- **Link Smart Chips**: 🔗 Auto-detected URL chips (GitHub, Google Drive, Figma, YouTube, Notion, Docs, etc.) with customizable labels and icons.
- **Star & Pin + Task Presets (Periods)**: ⭐ Pin top-priority tasks and organize workloads by terms, semesters, or custom project periods (e.g., `2569/1`).
- **Scalable List & Table Views**: Progressive batch rendering (`Show more` / collapsible Completed section) in **List View** and paginated bulk-action **Table View** built to stay smooth with 100–1,000+ tasks.

### 🔄 Daily Habits & Routines
- **Desktop Split Workspace & Mobile Tabbed Flow**: On Desktop (`lg+`), Today's habit checklist sits side-by-side with a **Sticky Live Daily Timeline** (`7:5` split); on Mobile/Tablet, switch cleanly across **`List | Timeline | Table`** in one tap without endless scrolling, plus a collapsible **Scheduled for Other Days** section.
- **Glassmorphic Daily Timeline & Live `NOW` Line**: Bright lavender-white glass timeline matching both Gradient and Solid Color Mode, featuring a 1-tap **7-Day Pill Strip (`Sun`–`Sat`)** styled with the Thai day-of-week palette, a real-time **red/pink `NOW` time indicator line** (auto-refreshing every 30s with midnight rollover), **direct check-off `✓` on today's blocks**, and click-to-edit schedules.
- **Live Status, Real Streaks & Compact Cards**: Displays true consecutive streaks (`calculateStreak`), live **`Now`** and **`Next`** indicators, concrete today time slots even for flexible schedules, generous touch-friendly checkboxes, quantitative goal counters (`+/-` + inline numeric input + live progress bars), and **Link Smart Chips** packed cleanly into compact 2-row cards on mobile.
- **Hero Progress & Streamlined Control Bar**: Hero banner embeds a live **Today's Progress Bar** (`Today | Done | Left | Progress %`) with an **All Done Today!** celebration state, paired with a single-row borderless Desktop Control Bar (`List | Table`, Routine selector with `Manage Routines` inside the dropdown footer, `All` / `Left` / `Done` pills, and live search) and a compact 2-row Mobile bar with a collapsible **`Filter`** drawer synced across List and Table views.
- **Weekly Timetable Modal**: Full 7-day horizontal grid styled with the Thai day-of-week palette, highlighting **Today's row**, with click-to-edit blocks and crisp **PNG / SVG** image export.
- **Shared Lifetime Habits & Per-Routine Schedules (`routineConfigs`)**: Share a single habit across multiple routines (`2569/1`, `Break`, `Exam Week`, etc.) with **continuous lifetime streaks & heatmaps**, while keeping **independent days, time slots, and quantitative targets per routine** (plus daily target snapshots `dailyTargets` so changing a target in a new term never distorts historical percentages).
  - **Add from Library & Copy on Create**: Reuse existing habits in 2 taps via the **`Create New | From Library`** switcher inside `+ Add Habit` (multi-select or customize schedule inline), or link all habits from an existing routine when creating a new Routine preset.
  - **Safe Remove vs. Permanent Delete & Merge Duplicates**: Removing a shared habit lets you **Remove from this Routine** (preserving lifetime history and other routines) or **Delete Permanently**; built-in **Merge Duplicates** in `Manage Routines` unifies legacy duplicate habit names into one continuous timeline while preserving each routine's schedule.

### 📊 Dual-Mode Analytics & Insights (Bento Dashboard)
- **Dual-Mode Switcher (`Habits | Tasks`)**: Switch seamlessly between **Habits Analytics** and **Tasks Analytics** inside a unified hero dashboard with dynamic 4-KPI summaries and instant background sync across pages.
- **Habits Bento Overview**:
  - **14-Day Momentum Trend**: Interactive daily completion bar chart with tap/hover inspection across the active routine (or `All Routines`).
  - **Weekday Rhythm (`Sun`–`Sat`)**: 90-day consistency breakdown styled with the Thai day-of-week palette, highlighting peak and lowest-rhythm days.
  - **Today's Pace & Spotlight**: Live progress bar for today's scheduled habits plus clickable **Top Performer** and **Needs Focus** cards.
  - **Top Control Bar & Search-Picker Combobox**: Positioned right beneath the Hero Banner—single-row borderless Desktop toolbar (`Routine` selector with contextual badges & leftover orphan cleanup, `Sort`, `All | 80%+ | <50%` tier pills, and an integrated **Search / Habit Picker Combobox** showing color dots, consistency %, and streaks) paired with a slim 2-row Mobile bar and collapsible **`Filter`** drawer.
  - **Independent 2-Column Masonry Cards & Zero-Hole Full Heatmap Expansion**: Clean decluttered cards featuring **Current Streak 🔥** (preserving active streaks while today is still in progress), **Best Streak 🏆**, fractional **Total Completions**, an **SVG Circular Consistency Ring**, attached **Link Smart Chips**, and a 7-day strip that expands **full 2-column width** with zero empty layout gaps while surrounding cards flow in independent columns—plus a viewport-pinned floating **`Collapse Heatmaps (N)`** pill whenever 2+ heatmaps are open.
- **Tasks Bento Overview**: Period-scoped (or `All Periods`) **Completion Mastery** donut + subtask progress bar, **Deadline Health** stacked distribution, **Next 7 Days Load** bar chart (matching Calendar's Smart Adaptive subtask deduplication), **Category Breakdown** with true hex colors, and a **Priority Radar** for overdue, due-soon, and pinned tasks.
- **Contribution Heatmap & Editable History**: GitHub-style activity heatmap automatically anchored to the earliest recorded start/completion date with non-overlapping month headers, a single-line live readout bar, and Today highlight ring; click any past date to edit **Completed**, **Partial**, **Not Scheduled (Excused)**, or **Missed** (pre-selecting the actual saved status) with optimistic UI updates and audio feedback.

### 🎨 Themes, Micro-Interactions & Backup
- **Unified Sticky Navbar & Mobile Floating Glass Dock**: Single-bar sticky Desktop header (`max-w-7xl` aligned) combining Profile (click to open Settings), centered Segmented Tabs (`Tasks | Daily Habits | Analytics`), Settings, and Sign Out—with `1`/`2`/`3` keyboard shortcuts and same-tab smooth scroll-to-top—plus a dark floating glass pill dock on Mobile/iPad (`< lg`) with safe-area inset and landscape support.
- **60–120 FPS UI Architecture**: Optimistic Firestore mutations, isolated Add/Edit modal states, `React.memo` + `O(1)` category/date-set lookups, `content-visibility: auto` list virtualization, idle/hover route chunk prefetching, and a GPU-composited stationary ambient canvas.
- **Tactile Polish & Multi-Theme Sound Engine**: GPU-accelerated **Click Spark Effect** on click/tap, singleton Web Audio API sound engine with capture-phase global click detection and distinct semantic sounds (tap, tab switch, subtask check, uncheck, completion chime, star sparkle, action pop, drag pickup/drop, delete, error) across 4 selectable sound themes (**Soft Bubble**, **Crisp Minimal**, **Playful Chime**, **Muted**) plus an adjustable **Volume Slider** (`Soft` / `Medium` / `Loud`) synced in Settings & JSON backups, skeleton shimmer loaders, hidden visual scrollbars, and adaptive toast notifications.
- **Standalone PWA Ready**: Installable as a fullscreen web app (`display: standalone`) on iPadOS/iOS Safari and Android Chrome with custom high-resolution PNG icons (`192×192`, `512×512`, maskable, and `180×180` Apple touch icon) and a lightweight network-first service worker.
- **Single-Viewport Auth Screen**: Split-panel Sign In / Sign Up showcase engineered to fit at 100% zoom across Desktop, iPad, and Mobile with Email/Password and Google Sign-In.
- **Live Theme, Typography Engine & Redesigned Settings**: 3-section Settings modal (**Appearance & Sound**, **Profile**, **Data & Account**) with a Desktop sidebar / Mobile segmented tabs, Dark Plum-Violet header, and high-contrast soft-lavender canvas. Switch between **Gradient Theme** and **High-Contrast Solid Color Mode**, pick from 11 curated Thai & English Google Fonts (including **IBM Plex Sans Thai**, **Bai Jamjuree**, **Prompt**, **Sarabun**, **Kanit**, etc.), and fine-tune Thai-optimized **Font Weight** (`Light & Airy`, `Balanced`, `Crisp Bold` with `font-synthesis-weight: none`) and **Letter Spacing** (`Tight`, `Normal`, `Relaxed`, `Wide`) via a single-line **Live Typography Preview** with safe Cancel revert.
- **Full JSON Backup (v2.3), Merge & Account Control**: Export v2.3 JSON backups (tasks, subtasks, deadlines, task & habit link chips, habits, per-routine `routineConfigs`, `dailyTargets` snapshots, original tracking start dates, categories, periods, routines, typography, theme & sound preferences), restore via **Replace** or intelligent duplicate-free **Merge** mode (100% compatible with older v2.x backups), reset individual modules, or permanently delete accounts with re-authentication (Email/Password & Google).

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript 5, Vite 5
- **Styling**: Tailwind CSS 3, Custom Glassmorphism & Solid Mode CSS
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
│   ├── calendar.ts                     # Weekday labels & harmonious Thai day-of-week palette
│   ├── colors.ts                       # Shared hex regex & pastel palettes for categories/habits
│   └── defaults.ts                     # Default category/preset names & weekday constants
├── context/
│   ├── AuthContext.tsx                 # Firebase Auth state & user profile synchronization
│   └── DataRefreshContext.tsx          # Cross-page refresh coordination
├── types/
│   └── index.ts                        # Shared domain interfaces (Task, DailyHabit, Category, etc.)
├── utils/
│   ├── audio.ts                        # Singleton Web Audio engine, 4 sound themes & semantic UI sounds
│   ├── categoryUtils.ts                # O(1) category map builder, display resolver & error mapping
│   ├── colorUtils.ts                   # Shared hex validation, rgba conversion & contrast helpers
│   ├── dateUtils.ts                    # Local date coercion, formatting & deadline status helpers
│   ├── fontUtils.ts                    # Curated Thai/English font registry (incl. IBM Plex Sans Thai) & Weight/Spacing controls
│   ├── gradientUtils.ts                # Gradient vs. Solid color mode switcher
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
│   ├── ui/                             # Shared primitives (ConfirmDialog, Toast, ClickSparkEffect, GlobalSoundEffects, TimePickerInput)
│   ├── tasks/                          # TaskItem, TasksTable, TasksFilterBar, TaskDeadlineFocusSidebar, TaskSmartChip, SubtaskDateControl
│   │   └── calendar/                   # TaskCalendarModal, CalendarMonthView, CalendarDayInspector, CalendarWeekView, CalendarMonthYearPicker, CalendarDragOverlay, useCalendarDrag, useCalendarSwipe
│   ├── habits/                         # HabitCard, HabitFormModal, HabitsTable, HabitTimeline, ContributionHeatmap, RoutineSelectorDropdown
│   ├── analytics/                      # HabitsOverviewBento, HabitAnalyticsCard, TasksAnalyticsView
│   ├── settings/                       # SettingsModal, ProfileSection, AppearanceSoundSection, DataDangerZoneTab, ImportBackupDialog, DeleteAccountDialog
│   └── modals/                         # CategoriesModal, TaskFormModal, ManageTaskPresetsModal, ManageHabitSetsModal, WeeklyScheduleModal, EditHabitHistoryModal
├── pages/
│   ├── AuthPage.tsx                    # Split-panel authentication shell & Settings/Sign Out modals
│   ├── MainPage.tsx                    # Unified Sticky Top Bar, Mobile Floating Dock & lazy-loaded tab router
│   ├── TasksPage.tsx                   # Task Hub Split Focus orchestrator with progressive rendering
│   ├── HabitsPage.tsx                  # Daily Habits Split Workspace (Checklist, Sticky Timeline & Table)
│   └── AnalyticsPage.tsx               # Dual-Mode (Habits & Tasks) Bento Analytics orchestrator
├── App.tsx
├── main.tsx
└── index.css                           # Global theme tokens, animations & Solid Color Mode overrides
```

---

## 📄 License

Distributed under the [MIT License](LICENSE).
