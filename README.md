# Second Brain Cockpit

Turn your Obsidian vault into a calm personal app with a dark frosted-glass look — on desktop and iPhone. Everything stays in plain Markdown files in your vault.

> The interface is currently in **Russian**. English UI is planned.

## Features

- **Widget dashboards** — drag, resize, create several dashboards.
  - **Day** — timeline of calendar events, today's tasks, quick capture.
  - **Habits** — grid by day with streaks and mood; stored as `habit: true` in daily notes.
  - **Tasks** — every `- [ ]` in your vault, due dates (`📅`), priorities.
  - **Projects, Areas, Goals, Inbox, Recent notes.**
  - **Books & courses** — tabs Reading / Want to read / Finished, progress and average rating.
  - **Subscriptions** — write lines like `Netflix — 599 ₽ каждый месяц 5 числа`; the widget shows days until payment and the monthly total, and exports reminders as an `.ics` file.
  - **Focus** — Pomodoro timer (25/5, 50/10, 90/15); finished sessions are logged to the daily note, with weekly stats.
- **Galaxy** — 3D map of your notes: folders are nebulae, notes are stars, links are threads. Rotate, zoom, search.
- **Command Center** (`Cmd/Ctrl + Shift + K`) — search and quick capture to tasks or inbox.
- **Weekly review** — every Sunday a note with stats is created automatically: tasks, habits, focus, subscriptions.
- **Design** — "Obsidian · Fog" theme, frosted glass, background: animated aurora, your own image or plain black, film grain.
- **Mobile** — bottom tab bar, single-column layout, lighter effects.

## Installation

**From Community plugins (after approval):**
1. Open **Settings → Community plugins**, turn off Restricted mode.
2. Click **Browse**, search for **Second Brain Cockpit**, click **Install**, then **Enable**.

**Manually:**
1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest).
2. Put them into `<your vault>/.obsidian/plugins/second-brain-cockpit/`.
3. Reload Obsidian and enable **Second Brain Cockpit** in **Settings → Community plugins**.

## Usage

1. Click the **brain icon** in the left ribbon, or run **Command palette → "Открыть кокпит" (Open cockpit)**.
2. In an empty vault, press **"Создать мой Второй мозг" (Create my Second Brain)** — it adds folders (`00 Inbox … 09 Templates`) and templates. Existing notes are never touched; folder names can be changed in the cockpit's **Settings → Structure**.
3. Click **"Настроить" (Customize)** on a dashboard to add, move or remove widgets.
4. Habits are the boolean properties of the daily-note template, or add them from the Habits widget.
5. Change the background in **Settings → Background**; put your own images into `05 Ресурсы/Фоны`.
6. Optional: install **Full Calendar** to see your calendar events in the Day widget.

## Privacy

- Works fully offline. The plugin makes **no network requests** and has no analytics.
- It reads and writes only files inside your vault (to build task lists, habits, the galaxy and weekly reviews).
- Links you add yourself to the "Quick links" widget open in your browser.

---

## Кратко по-русски

Превращает хранилище Obsidian в личное приложение: тёмное матовое стекло, кокпит из виджетов (день, задачи, привычки, книги, подписки, фокус-таймер), 3D-галактика заметок, быстрая запись и обзор недели. Работает офлайн, все данные — обычные Markdown-файлы.

**Установка:** Настройки → Сторонние плагины → Обзор → «Second Brain Cockpit» → Установить → Включить. Затем иконка мозга слева.

## Building

App code lives in `src/app/` (HTML + modules), the plugin entry in `src/main.js`. Run `python3 build.py` to bundle everything into `main.js`.

## License

MIT
