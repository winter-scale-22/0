const STORAGE_KEY = "winter_school_multipage_v2";
const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_STATE = {
  colorScheme: "teal-dark",
  focusMinutesToday: 0,
  streakDays: 1,
  lastStreakIncrementAt: Date.now(),
  weatherCity: "Doha",
  weatherLat: 25.2854,
  weatherLon: 51.531,
  trackTitle: "Lo-Fi Study & Drills",
  trackSub: "Focus Queue",
  soundGraphActive: true,
  pomodoro: {
    mode: "focus",
    remainingSeconds: 25 * 60,
    isRunning: false,
    subjectId: "sub-science",
    barDismissed: false
  },
  subjects: [
    {
      id: "sub-science",
      name: "Science",
      checklist: [
        { id: "c1", text: "Review core science concepts", done: false },
        { id: "c2", text: "Complete practice problems", done: false }
      ]
    },
    {
      id: "sub-profile",
      name: "Profile Building",
      checklist: [
        { id: "c3", text: "Outline winter project", done: false },
        { id: "c4", text: "Update activity log", done: false }
      ]
    },
    {
      id: "sub-sports",
      name: "Sports Tournament Prep",
      checklist: [
        { id: "c5", text: "Conditioning & endurance session", done: false },
        { id: "c6", text: "Agility & drills", done: false }
      ]
    }
  ],
  timetable: [
    { id: "t-sun-rest", title: "Rest", day: "Sun", start: "00:00", end: "01:00", room: "Weekly Reset", color: "dark" },
    { id: "t1", title: "Science Study", day: "Mon", start: "09:30", end: "11:00", room: "Desk", color: "teal" },
    { id: "t2", title: "Tournament Prep", day: "Tue", start: "16:00", end: "17:30", room: "Court / Field", color: "dark" },
    { id: "t3", title: "Profile Building", day: "Wed", start: "11:00", end: "12:30", room: "Study Space", color: "teal-deep" }
  ],
  notes: [],
  files: [],
  musicLinks: []
};

const MODE_SECONDS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const merged = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      pomodoro: { ...structuredClone(DEFAULT_STATE.pomodoro), ...(parsed.pomodoro || {}) }
    };
    // Ensure Rest every Sunday at 00:00 AM is always present
    const hasSunRest = merged.timetable.some((b) => b.day === "Sun" && b.start === "00:00");
    if (!hasSunRest) {
      merged.timetable.unshift({
        id: "t-sun-rest",
        title: "Rest",
        day: "Sun",
        start: "00:00",
        end: "01:00",
        room: "Weekly Reset",
        color: "dark"
      });
    }
    return merged;
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function recordActivityForStreak(state) {
  const now = Date.now();
  const last = Number(state.lastStreakIncrementAt) || now;
  if (now - last >= DAY_MS) {
    state.streakDays = Math.max(1, (Number(state.streakDays) || 1) + 1);
    state.lastStreakIncrementAt = now;
  } else if (!state.streakDays || state.streakDays < 1) {
    state.streakDays = 1;
    state.lastStreakIncrementAt = now;
  }
}

function formatSeconds(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const m = Math.floor(safe / 60).toString().padStart(2, "0");
  const s = (safe % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function renderSidebarSubjectsDropdown(state, activeSubjectId) {
  const container = document.getElementById("sidebarSubjectsDropdown");
  if (!container) return;
  container.innerHTML = state.subjects
    .map(
      (sub) =>
        `<a class="sidebar-sublink ${sub.id === activeSubjectId ? "active" : ""}" href="subject.html?id=${encodeURIComponent(sub.id)}"><span>${escapeHtml(sub.name)}</span></a>`
    )
    .join("");
}

function initSharedChrome(activePageKey, onStateChange, activeSubjectId = null) {
  let state = loadState();
  document.body.setAttribute("data-scheme", state.colorScheme || "teal-dark");

  document.querySelectorAll(".nav-link").forEach((a) => {
    a.classList.toggle("active", a.dataset.page === activePageKey);
  });

  renderSidebarSubjectsDropdown(state, activeSubjectId);

  const streakEl = document.getElementById("streakDaysText");
  if (streakEl) {
    const days = Math.max(1, Number(state.streakDays) || 1);
    streakEl.textContent = `${days} ${days === 1 ? "Day" : "Days"}`;
  }

  const widget = document.getElementById("nowPlayingWidget");
  if (widget) {
    document.getElementById("nowPlayingTrack").textContent = state.trackTitle || "Focus Audio";
    document.getElementById("nowPlayingArtist").textContent = state.trackSub || "Now Playing";
    document.getElementById("soundGraph").classList.toggle("paused", !state.soundGraphActive);

    widget.addEventListener("click", () => {
      state = loadState();
      state.soundGraphActive = !state.soundGraphActive;
      saveState(state);
      document.getElementById("soundGraph").classList.toggle("paused", !state.soundGraphActive);
    });
  }

  function syncTopBar() {
    state = loadState();
    renderSidebarSubjectsDropdown(state, activeSubjectId);
    const p = state.pomodoro;
    const bar = document.getElementById("topPomodoroBar");
    const reopenBtn = document.getElementById("reopenTopBarBtn");
    const started = p.isRunning || p.remainingSeconds !== MODE_SECONDS[p.mode];

    if (bar) {
      bar.classList.toggle("hidden", !(started && !p.barDismissed));
      document.getElementById("topTimerDisplay").textContent = formatSeconds(p.remainingSeconds);
      document.getElementById("topTimerMode").textContent =
        p.mode === "focus" ? "Focus" : p.mode === "short" ? "Short Break" : "Long Break";
      const sub = state.subjects.find((s) => s.id === p.subjectId);
      document.getElementById("topTimerSubject").textContent = sub ? sub.name : "General";
      const topToggle = document.getElementById("topToggleBtn");
      if (topToggle) {
        topToggle.innerHTML = `<i data-lucide="${p.isRunning ? "pause" : "play"}"></i><span>${p.isRunning ? "Pause" : "Resume"}</span>`;
      }
    }

    if (reopenBtn) {
      reopenBtn.classList.toggle("hidden", !(started && p.barDismissed));
    }

    if (typeof onStateChange === "function") onStateChange(state);
    refreshIcons();
  }

  const intervalId = setInterval(() => {
    state = loadState();
    if (!state.pomodoro.isRunning) return;
    if (state.pomodoro.remainingSeconds > 0) {
      state.pomodoro.remainingSeconds -= 1;
      saveState(state);
    } else {
      state.pomodoro.isRunning = false;
      if (state.pomodoro.mode === "focus") {
        state.focusMinutesToday = (Number(state.focusMinutesToday) || 0) + 25;
        recordActivityForStreak(state);
      }
      saveState(state);
    }
    syncTopBar();
  }, 1000);

  document.getElementById("topToggleBtn")?.addEventListener("click", () => {
    state = loadState();
    state.pomodoro.isRunning = !state.pomodoro.isRunning;
    state.pomodoro.barDismissed = false;
    saveState(state);
    syncTopBar();
  });

  document.getElementById("topResetBtn")?.addEventListener("click", () => {
    state = loadState();
    state.pomodoro.isRunning = false;
    state.pomodoro.remainingSeconds = MODE_SECONDS[state.pomodoro.mode];
    state.pomodoro.barDismissed = false;
    saveState(state);
    syncTopBar();
  });

  document.getElementById("topCloseBtn")?.addEventListener("click", () => {
    state = loadState();
    state.pomodoro.barDismissed = true;
    saveState(state);
    syncTopBar();
  });

  document.getElementById("reopenTopBarBtn")?.addEventListener("click", () => {
    state = loadState();
    state.pomodoro.barDismissed = false;
    saveState(state);
    syncTopBar();
  });

  syncTopBar();
  refreshIcons();

  return {
    getState: () => loadState(),
    updateState: (mutator) => {
      const next = loadState();
      mutator(next);
      saveState(next);
      syncTopBar();
      return next;
    },
    stopInterval: () => clearInterval(intervalId)
  };
}
