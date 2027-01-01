import { localeFor } from "./locale";

export const en = {
  common: {
    loading: "Loading …",
    loadFailed: "Loading failed",
    saveFailed: "Saving failed",
    actionFailed: "That didn’t work",
    requestFailed: (status: number) => `Request failed (${status})`,
    csrfFailed: (status: number) => `Could not load CSRF token (${status})`,
    csrfInvalid: "Invalid CSRF token response",
    add: "Add",
    save: "Save",
    cancel: "Cancel",
    remove: "Remove",
    delete: "Delete",
    edit: "Edit",
    clickToEdit: "Click to edit",
    title: "Title",
    next: "Next →",
    toToday: "Go to Today →",
  },

  kinds: {
    inbox: "Inbox",
    task: "Task",
    someday: "Maybe",
    note: "Note",
  },

  login: {
    claim:
      "Capture everything, sort it once a week, and let yourself forget the rest.",
    signIn: "Sign in",
  },

  nav: {
    openMenu: "Open menu",
    closeMenu: "Close menu",
    today: "Today",
    inbox: "Inbox",
    search: "Search",
    searchHint: "Press / to search",
    capture: "Capture",
    review: "Weekly review",
    settings: "Settings",
    account: "Account",
    signOut: "Sign out",
    unsorted: (count: number) => `${count} unsorted`,
  },

  spaces: {
    heading: "Spaces",
    add: "+ New space",
    placeholder: "e.g. Work, Garden, Music …",
    moveUp: "Move up",
    moveDown: "Move down",
    color: (color: string) => `Color ${color}`,
    rename: "Rename",
    renameNamed: (name: string) => `Rename ${name}`,
    deleteNamed: (name: string) => `Delete ${name}`,
    confirmDelete: (name: string) =>
      `Delete “${name}”? All its tasks, maybe items and notes will be permanently lost.`,
  },

  space: {
    eyebrow: "Space",
    tabsLabel: "Sections of this space",
    tasks: "Tasks",
    someday: "Maybe",
    notes: "Notes",
    noTasks: "No tasks in this space yet.",
    somedayPlaceholder: "Maybe someday …",
    noSomeday: "No maybe items yet. Park ideas for later here.",
  },

  quickCapture: {
    placeholder: "What’s on your mind?",
    label: "Quick capture",
    saved: "In your inbox ✓",
    failed: "Failed. Try again?",
    keyHint: "Press N to jump to this field",
  },

  capture: {
    eyebrow: "Capture",
    title: "Get it out of your head",
    placeholder: "Thought, task, idea …",
    label: "New item",
    submit: "Capture",
    recent: "Just captured",
    toInbox: "Go to inbox →",
  },

  home: {
    greeting: (hour: number): string => {
      if (hour >= 5 && hour < 12) return "Good morning.";
      if (hour >= 12 && hour < 18) return "Good afternoon.";
      return "Good evening.";
    },
    summary: (count: number) =>
      `${count} ${count === 1 ? "thing" : "things"} for today.`,
    inboxCount: (count: number) =>
      `${count} ${count === 1 ? "thought" : "thoughts"} in your inbox`,
    inboxWaiting: (_count: number) => "waiting to be sorted →",
    neverReviewed: "You haven’t done a weekly review yet",
    lastReview: (days: number) =>
      `Your last weekly review was ${days} days ago`,
    startReview: "Start review →",
    emptyTitle: "Nothing due today.",
    emptyHint: "Give tasks a date or mark them with ★ to see them here.",
    overdue: "Overdue",
    today: "Today",
    nothingToday: "Nothing scheduled for today.",
    important: "Important",
  },

  inbox: {
    heading: "Inbox",
    allSorted: "All sorted",
    toSort: (count: number) =>
      `${count} ${count === 1 ? "item" : "items"} to sort`,
    intro:
      "Everything you capture lands here. Give each item a place, or delete it.",
    noSpaces:
      "You don’t have any spaces yet. Add one in the sidebar (e.g. “Work” or “Home”), then you can sort your items here.",
    emptyTitle: "Your inbox is empty. All sorted.",
    emptyHint: (
      <>
        Type new thoughts into the field above at any time (press <kbd>n</kbd>).
      </>
    ),
    editTitle: "Edit title",
    chooseSpace: "Choose space",
    dateLabel: "Date for the task (optional)",
    dateHint: "Applies when you sort this as a task.",
  },

  tasks: {
    placeholder: "New task …",
    empty: "No tasks.",
    repeats: (rule: string) => `Repeats: ${rule}`,
    toggleDone: "Toggle done",
    changeDue: "Change due date",
    setDue: "Set due date",
    promoteHint: "Turn into a task",
    promote: "→ Task",
    togglePriority: "Toggle important",
    linkPlaceholder: "Link (optional), e.g. https://…",
    linkLabel: "Link (optional)",
    linkInvalid: "The link must start with https://, http:// or obsidian://",
    space: "Space",
  },

  notes: {
    placeholder: "New note …",
    empty: "No notes in this space yet.",
    bodyPlaceholder: "Details, thoughts, links …",
    bodyLabel: "Content",
  },

  link: {
    openObsidian: "Open in Obsidian",
    openObsidianFile: (file: string) => `Open in Obsidian: ${file}`,
    open: (host: string) => `Open link: ${host}`,
  },

  due: {
    presetToday: "Today",
    presetTomorrow: "Tomorrow",
    presetNextWeek: "Next week",
    date: "Date",
    time: "Time (optional)",
    today: "today",
    tomorrow: "tomorrow",
    yesterday: "yesterday",
    /** Short date, e.g. "Tue, Dec 8" */
    shortDate: (date: Date, withYear: boolean) =>
      date.toLocaleDateString(localeFor("en"), {
        weekday: "short",
        day: "numeric",
        month: "short",
        ...(withYear ? { year: "numeric" } : {}),
      }),
  },

  repeat: {
    label: "Repeat",
    never: "Don’t repeat",
    custom: "Custom …",
    every: "Every",
    interval: "Interval",
    unit: "Unit",
    fixed: {
      daily: "Daily",
      weekdays: "Weekdays",
      weekly: "Weekly",
      monthly: "Monthly",
    },
    units: (count: number) =>
      count === 1
        ? { days: "day", weeks: "week", months: "month", years: "year" }
        : { days: "days", weeks: "weeks", months: "months", years: "years" },
    single: {
      days: "Daily",
      weeks: "Weekly",
      months: "Monthly",
      years: "Yearly",
    },
    everyN: (count: number, unit: string) => `Every ${count} ${unit}`,
  },

  undo: {
    deleted: (count: number) =>
      count === 1 ? "Item deleted" : `${count} items deleted`,
    undo: "Undo",
    failed: "Deleting failed",
  },

  search: {
    eyebrow: "Search",
    title: "Search everything",
    placeholder: "Tasks, notes, inbox …",
    label: "Search term",
    failed: "Search failed",
    nothing: "Nothing found.",
    more: "There are more results. Keep typing to narrow them down.",
    done: "done",
  },

  review: {
    eyebrow: "Weekly review",
    stepsLabel: "Steps",
    stepInbox: "Clear your inbox",
    stepSpaces: "Go through your spaces",
    stepDone: "Done",
    /** Keyboard shortcuts for sorting; "s" (skip) and 1–9 are taken */
    keys: { task: "t", someday: "m", note: "n" },
    deleteKey: "Del",
    skip: "Skip",
    shortcuts: "Keys:",
    progress: (index: number, total: number) => `${index} of ${total}`,
    spaceProgress: (index: number, total: number) =>
      `Space ${index} of ${total}`,
    inboxEmpty: "Your inbox is empty.",
    inboxFinished: "That’s the whole inbox.",
    inboxNext: "Next up: a quick look at each space.",
    noSpacesHint:
      "You don’t have any spaces yet. Add one in the sidebar, then you can sort your items here.",
    date: "Date (optional)",
    skipInbox: "Leave the inbox for later, go to spaces →",
    noSpaces: "No spaces yet.",
    openTasks: "Open tasks",
    noOpenTasks: "No open tasks.",
    noSomeday: "No maybe items.",
    back: "← Back",
    finish: "Finish →",
    doneTitle: "Well done. Everything is in its place.",
    sorted: (count: number) => (
      <>
        <strong>{count}</strong> {count === 1 ? "item" : "items"} sorted
      </>
    ),
    deleted: (count: number) => (
      <>
        <strong>{count}</strong> deleted
      </>
    ),
    completed: (count: number) => (
      <>
        <strong>{count}</strong> {count === 1 ? "task" : "tasks"} completed
      </>
    ),
    saveFailed: "Your weekly review could not be saved.",
  },

  settings: {
    title: "Settings",
    reviewTitle: "Weekly review",
    reviewHint: (last: string) => (
      <>
        When would you like to go through your week? Last review:{" "}
        <strong>{last}</strong>.
      </>
    ),
    never: "never",
    startNow: "Start now →",
    day: "Day",
    time: "Time",
    timezone: "Time zone",
    timezonePlaceholder: "e.g. Europe/London",
    browserTimezone: (timezone: string) => (
      <>
        Your browser reports <strong>{timezone}</strong>.
      </>
    ),
    useTimezone: "Use it",
    saved: "Saved ✓",
    saving: "Saving …",
    saveFailed: "Saving failed. Is the time zone valid?",
  },

  language: {
    title: "Language",
    hint: "Applies to all your devices and to notifications.",
  },

  theme: {
    title: "Appearance",
    hint: "Applies to this device.",
    legend: "Color scheme",
    system: "System",
    light: "Light",
    dark: "Dark",
  },

  push: {
    title: "Notifications",
    hint: "Reminders for tasks with a time and for your weekly review. This applies to the current device only, so turn it on once on each phone and computer.",
    checking: "Checking …",
    unsupportedIos:
      "On iPhone, notifications only work when you install SpaceTodo via “Share → Add to Home Screen” and open it from there.",
    unsupported: "This browser doesn’t support push notifications.",
    disabled:
      "Push isn’t set up on the server yet (VAPID keys are missing in .env).",
    denied:
      "Notifications are blocked for this site. You can allow them again in your browser settings.",
    failed: "That didn’t work.",
    testSent: (count: number) =>
      `Test sent to ${count} ${count === 1 ? "device" : "devices"}.`,
    testNobody: "No device reached.",
    testFailed: "Test failed.",
    active: "Active on this device ✓",
    sendTest: "Send test",
    turnOff: "Turn off",
    turnOn: "Turn on notifications",
  },

  scopes: {
    read: "Read only",
    write: "Read and change",
  },

  access: {
    legend: "Access to",
    modes: {
      all: "All spaces and the inbox, including future spaces",
      selected: "Only selected spaces",
    },
    badge: (mode: "all" | "selected"): string =>
      mode === "all" ? "All spaces" : "Selected spaces",
    read: "Read",
    write: "Write",
    switchLabel: (name: string, right: "read" | "write") =>
      `${name}: ${right === "read" ? "read" : "write"}`,
    newSpaces:
      "New spaces stay hidden from the assistant until you turn them on here.",
    nothing: "Nothing selected yet: the assistant can’t see anything.",
    readOnlyConnection:
      "You allowed this assistant to read only. To let it write, disconnect it and sign in again.",
    edit: "Access",
    editNamed: (name: string) => `Access of ${name}`,
    close: "Close",
  },

  connections: {
    title: "AI assistants (MCP)",
    hint: (
      <>
        An AI assistant such as Claude can read your spaces and items and, if
        you allow it, add tasks, tick them off and sort your inbox. Add the
        server in your assistant and sign in there. In Claude Code, use{" "}
        <strong>/mcp</strong>.
      </>
    ),
    otherClients: "Other MCP clients (Streamable HTTP)",
    copy: "Copy",
    copied: "Copied ✓",
    none: "No assistant connected yet.",
    meta: (connected: string, lastUsed: string | null) =>
      `connected ${connected} · ${lastUsed ? `last used ${lastUsed}` : "never used"}`,
    disconnect: "Disconnect",
    disconnectFailed: "Disconnecting failed",
    confirmDisconnect: (name: string) =>
      `Disconnect “${name}”? The assistant loses access immediately and has to sign in again.`,
  },

  connect: {
    title: (client: string) => `“${client}” wants to access your SpaceTodo`,
    signedInAs: (account: string) => (
      <>
        Signed in as <strong>{account}</strong>.
      </>
    ),
    hint: (target: string) => (
      <>
        You will then return to <strong>{target}</strong>. Only allow this if
        you just started the sign-in yourself.
      </>
    ),
    previous:
      "Your choice from the last time is already filled in. Please check it.",
    permissions: "Permissions",
    allow: "Allow",
    deny: "Deny",
    failed: "That didn’t work",
    done: "Done. You can close this window.",
  },
};

export type Messages = typeof en;
