import type { Messages } from "./en";

const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mär",
  "Apr",
  "Mai",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Okt",
  "Nov",
  "Dez",
];

export const de: Messages = {
  common: {
    loading: "wird geladen …",
    loadFailed: "Laden fehlgeschlagen",
    saveFailed: "Speichern fehlgeschlagen",
    actionFailed: "Aktion fehlgeschlagen",
    requestFailed: (status) => `Anfrage fehlgeschlagen (${status})`,
    csrfFailed: (status) =>
      `CSRF-Token konnte nicht geladen werden (${status})`,
    csrfInvalid: "Ungültige CSRF-Token-Antwort",
    add: "Hinzufügen",
    save: "Speichern",
    cancel: "Abbrechen",
    remove: "Entfernen",
    delete: "Löschen",
    edit: "Bearbeiten",
    clickToEdit: "Klicken zum Bearbeiten",
    title: "Titel",
    next: "Weiter →",
    toToday: "Zu Heute →",
  },

  kinds: {
    inbox: "Eingang",
    task: "Aufgabe",
    someday: "Vielleicht",
    note: "Notiz",
  },

  login: {
    claim:
      "Alles festhalten, einmal pro Woche sortieren, den Rest vergessen dürfen.",
    signIn: "Anmelden",
  },

  nav: {
    openMenu: "Menü öffnen",
    closeMenu: "Menü schließen",
    today: "Heute",
    inbox: "Eingang",
    search: "Suche",
    searchHint: "Taste / öffnet die Suche",
    capture: "Erfassen",
    review: "Rückschau",
    settings: "Einstellungen",
    account: "Konto",
    signOut: "Abmelden",
    unsorted: (count) => `${count} unsortiert`,
  },

  spaces: {
    heading: "Bereiche",
    add: "+ Neuer Space",
    placeholder: "z. B. Job, Garten, Musik …",
    moveUp: "nach oben",
    moveDown: "nach unten",
    color: (color) => `Farbe ${color}`,
    rename: "Umbenennen",
    renameNamed: (name) => `${name} umbenennen`,
    deleteNamed: (name) => `${name} löschen`,
    confirmDelete: (name) =>
      `"${name}" wirklich löschen? Alle Aufgaben, Vielleicht-Einträge und Notizen darin gehen unwiderruflich verloren.`,
  },

  space: {
    eyebrow: "Space",
    tabsLabel: "Bereiche im Space",
    tasks: "Aufgaben",
    someday: "Vielleicht",
    notes: "Notizen",
    noTasks: "Noch keine Aufgaben in diesem Space.",
    somedayPlaceholder: "Irgendwann mal …",
    noSomeday:
      "Nichts auf der Vielleicht-Liste. Ideen für später kannst du hier parken.",
  },

  quickCapture: {
    placeholder: "Was geht dir durch den Kopf?",
    label: "Schnell erfassen",
    saved: "Im Eingang ✓",
    failed: "Fehler – nochmal?",
    keyHint: "Taste N fokussiert das Feld",
  },

  capture: {
    eyebrow: "Erfassen",
    title: "Raus aus dem Kopf",
    placeholder: "Gedanke, Aufgabe, Idee …",
    label: "Neuer Eintrag",
    submit: "Erfassen",
    recent: "Gerade erfasst",
    toInbox: "Zum Eingang →",
  },

  home: {
    greeting: (hour) => {
      if (hour >= 5 && hour < 11) return "Guten Morgen.";
      if (hour >= 11 && hour < 18) return "Guten Tag.";
      return "Guten Abend.";
    },
    summary: (count) => `${count} ${count === 1 ? "Ding" : "Dinge"} für heute.`,
    inboxCount: (count) =>
      `${count} ${count === 1 ? "Gedanke" : "Gedanken"} im Eingang`,
    inboxWaiting: (count) =>
      `${count === 1 ? "wartet" : "warten"} aufs Sortieren →`,
    neverReviewed: "Noch keine Rückschau gemacht",
    lastReview: (days) => `Letzte Rückschau vor ${days} Tagen`,
    startReview: "Rückschau starten →",
    emptyTitle: "Heute ist nichts fällig.",
    emptyHint:
      "Gib Aufgaben ein Datum oder markiere sie mit ★, damit sie hier erscheinen.",
    overdue: "Überfällig",
    today: "Heute",
    nothingToday: "Für heute ist nichts terminiert.",
    important: "Wichtig",
  },

  inbox: {
    heading: "Eingang",
    allSorted: "Alles sortiert",
    toSort: (count) =>
      `${count} ${count === 1 ? "Eintrag" : "Einträge"} zum Sortieren`,
    intro:
      "Alles, was du schnell erfasst hast, landet hier. Gib jedem Eintrag einen Platz — oder lösch ihn.",
    noSpaces:
      "Du hast noch keinen Space. Leg links in der Seitenleiste einen an (z.\u00a0B. „Job“ oder „Haushalt“), dann kannst du hier einsortieren.",
    emptyTitle: "Eingang leer – alles sortiert.",
    emptyHint: (
      <>
        Neue Gedanken kannst du jederzeit oben eintippen (Taste <kbd>n</kbd>).
      </>
    ),
    editTitle: "Titel bearbeiten",
    chooseSpace: "Space wählen",
    dateLabel: "Datum für die Aufgabe (optional)",
    dateHint: "Gilt beim Einsortieren als Aufgabe.",
  },

  tasks: {
    placeholder: "Neue Aufgabe …",
    empty: "Keine Aufgaben.",
    repeats: (rule) => `Wiederholt sich: ${rule}`,
    toggleDone: "erledigt umschalten",
    changeDue: "Termin ändern",
    setDue: "Termin setzen",
    promoteHint: "Zur Aufgabe machen",
    promote: "→ Aufgabe",
    togglePriority: "Priorität umschalten",
    linkPlaceholder: "Link (optional), z. B. https://…",
    linkLabel: "Link (optional)",
    linkInvalid:
      "Der Link muss mit https://, http:// oder obsidian:// beginnen",
    space: "Space",
  },

  notes: {
    placeholder: "Neue Notiz …",
    empty: "Noch keine Notizen in diesem Space.",
    bodyPlaceholder: "Details, Gedanken, Links …",
    bodyLabel: "Inhalt",
  },

  link: {
    openObsidian: "In Obsidian öffnen",
    openObsidianFile: (file) => `In Obsidian öffnen: ${file}`,
    open: (host) => `Link öffnen: ${host}`,
  },

  due: {
    presetToday: "Heute",
    presetTomorrow: "Morgen",
    presetNextWeek: "Nächste Woche",
    date: "Datum",
    time: "Uhrzeit (optional)",
    today: "heute",
    tomorrow: "morgen",
    yesterday: "gestern",
    // Shorter than Intl, which writes "Mo., 8. Dez."
    shortDate: (date, withYear) =>
      `${WEEKDAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}${
        withYear ? ` ${date.getFullYear()}` : ""
      }`,
  },

  repeat: {
    label: "Wiederholen",
    never: "Nicht wiederholen",
    custom: "Individuell …",
    every: "Alle",
    interval: "Abstand",
    unit: "Einheit",
    fixed: {
      daily: "Täglich",
      weekdays: "Werktags",
      weekly: "Wöchentlich",
      monthly: "Monatlich",
    },
    units: () => ({
      days: "Tage",
      weeks: "Wochen",
      months: "Monate",
      years: "Jahre",
    }),
    single: {
      days: "Täglich",
      weeks: "Wöchentlich",
      months: "Monatlich",
      years: "Jährlich",
    },
    everyN: (count, unit) => `Alle ${count} ${unit}`,
  },

  undo: {
    deleted: (count) =>
      count === 1 ? "Eintrag gelöscht" : `${count} Einträge gelöscht`,
    undo: "Rückgängig",
    failed: "Löschen fehlgeschlagen",
  },

  search: {
    eyebrow: "Suche",
    title: "Alles durchsuchen",
    placeholder: "Aufgaben, Notizen, Eingang …",
    label: "Suchbegriff",
    failed: "Suche fehlgeschlagen",
    nothing: "Nichts gefunden.",
    more: "Es gibt noch mehr Treffer. Gib mehr ein, um sie einzugrenzen.",
    done: "erledigt",
  },

  review: {
    eyebrow: "Rückschau",
    stepsLabel: "Schritte",
    stepInbox: "Eingang leeren",
    stepSpaces: "Spaces durchgehen",
    stepDone: "Fertig",
    keys: { task: "a", someday: "v", note: "n" },
    deleteKey: "Entf",
    skip: "Überspringen",
    shortcuts: "Tasten:",
    progress: (index, total) => `${index} von ${total}`,
    spaceProgress: (index, total) => `Space ${index} von ${total}`,
    inboxEmpty: "Dein Eingang ist leer.",
    inboxFinished: "Eingang durchgesehen.",
    inboxNext: "Weiter geht’s mit einem kurzen Blick in jeden Space.",
    noSpacesHint:
      "Du hast noch keinen Space. Leg links in der Seitenleiste einen an, dann kannst du hier einsortieren.",
    date: "Datum (optional)",
    skipInbox: "Eingang später – weiter zu den Spaces →",
    noSpaces: "Noch keine Spaces.",
    openTasks: "Offene Aufgaben",
    noOpenTasks: "Keine offenen Aufgaben.",
    noSomeday: "Nichts auf der Vielleicht-Liste.",
    back: "← Zurück",
    finish: "Abschließen →",
    doneTitle: "Gut gemacht. Alles ist an seinem Platz.",
    sorted: (count) => (
      <>
        <strong>{count}</strong> {count === 1 ? "Eintrag" : "Einträge"}{" "}
        einsortiert
      </>
    ),
    deleted: (count) => (
      <>
        <strong>{count}</strong> gelöscht
      </>
    ),
    completed: (count) => (
      <>
        <strong>{count}</strong> {count === 1 ? "Aufgabe" : "Aufgaben"} erledigt
      </>
    ),
    saveFailed: "Die Rückschau konnte nicht gespeichert werden.",
  },

  settings: {
    title: "Einstellungen",
    reviewTitle: "Wöchentliche Rückschau",
    reviewHint: (last) => (
      <>
        Wann möchtest du deine Woche durchgehen? Letzte Rückschau:{" "}
        <strong>{last}</strong>.
      </>
    ),
    never: "noch nie",
    startNow: "Jetzt starten →",
    day: "Tag",
    time: "Uhrzeit",
    timezone: "Zeitzone",
    timezonePlaceholder: "z. B. Europe/Berlin",
    browserTimezone: (timezone) => (
      <>
        Dein Browser meldet <strong>{timezone}</strong>.
      </>
    ),
    useTimezone: "übernehmen",
    saved: "Gespeichert ✓",
    saving: "Speichert …",
    saveFailed: "Speichern fehlgeschlagen – ist die Zeitzone gültig?",
  },

  language: {
    title: "Sprache",
    hint: "Gilt für alle deine Geräte und für Benachrichtigungen.",
  },

  theme: {
    title: "Darstellung",
    hint: "Gilt für dieses Gerät.",
    legend: "Farbschema",
    system: "Wie System",
    light: "Hell",
    dark: "Dunkel",
  },

  push: {
    title: "Benachrichtigungen",
    hint: "Erinnerungen für Aufgaben mit Uhrzeit und für deine wöchentliche Rückschau. Gilt für dieses Gerät; aktiviere es auf Handy und PC jeweils einmal.",
    checking: "wird geprüft …",
    unsupportedIos:
      "Auf dem iPhone funktionieren Benachrichtigungen nur, wenn du SpaceTodo über „Teilen → Zum Home-Bildschirm“ installierst und von dort öffnest.",
    unsupported: "Dieser Browser unterstützt keine Push-Benachrichtigungen.",
    disabled:
      "Push ist auf dem Server noch nicht eingerichtet (VAPID-Schlüssel fehlen in der .env).",
    denied:
      "Benachrichtigungen sind für diese Seite blockiert. Du kannst sie in den Browser-Einstellungen wieder erlauben.",
    failed: "Das hat nicht geklappt.",
    testSent: (count) =>
      `Test gesendet an ${count} ${count === 1 ? "Gerät" : "Geräte"}.`,
    testNobody: "Kein Gerät erreicht.",
    testFailed: "Test fehlgeschlagen.",
    active: "Aktiv auf diesem Gerät ✓",
    sendTest: "Test senden",
    turnOff: "Ausschalten",
    turnOn: "Benachrichtigungen aktivieren",
  },

  scopes: {
    read: "Nur lesen",
    write: "Lesen und ändern",
  },

  access: {
    legend: "Zugriff auf",
    modes: {
      all: "Alle Spaces und den Eingang, auch künftige Spaces",
      selected: "Nur ausgewählte Spaces",
    },
    badge: (mode) => (mode === "all" ? "Alle Spaces" : "Ausgewählte Spaces"),
    read: "Lesen",
    write: "Schreiben",
    switchLabel: (name, right) =>
      `${name}: ${right === "read" ? "Lesen" : "Schreiben"}`,
    newSpaces:
      "Neue Spaces sieht der Assistent erst, wenn du sie hier einschaltest.",
    nothing: "Noch nichts ausgewählt: Der Assistent sieht nichts.",
    readOnlyConnection:
      "Dieser Assistent darf nur lesen. Damit er schreiben kann, trenne ihn und melde ihn neu an.",
    edit: "Zugriff",
    editNamed: (name) => `Zugriff von ${name}`,
    close: "Schließen",
  },

  connections: {
    title: "KI-Assistenten (MCP)",
    hint: (
      <>
        Ein KI-Assistent wie Claude kann deine Spaces und Einträge lesen und,
        wenn du es erlaubst, Aufgaben anlegen, abhaken und die Inbox sortieren.
        Füge den Server im Assistenten hinzu und melde dich dort an. In Claude
        Code geht das mit <strong>/mcp</strong>.
      </>
    ),
    otherClients: "Andere MCP-Clients (Streamable HTTP)",
    copy: "Kopieren",
    copied: "Kopiert ✓",
    none: "Noch kein Assistent verbunden.",
    meta: (connected, lastUsed) =>
      `verbunden seit ${connected} · zuletzt benutzt ${lastUsed ?? "nie"}`,
    disconnect: "Trennen",
    disconnectFailed: "Trennen fehlgeschlagen",
    confirmDisconnect: (name) =>
      `„${name}“ trennen? Der Assistent verliert sofort den Zugriff und muss sich neu anmelden.`,
  },

  connect: {
    title: (client) => `„${client}“ möchte auf dein SpaceTodo zugreifen`,
    signedInAs: (account) => (
      <>
        Angemeldet als <strong>{account}</strong>.
      </>
    ),
    hint: (target) => (
      <>
        Danach geht es zurück zu <strong>{target}</strong>. Erlaube das nur,
        wenn du die Anmeldung gerade selbst gestartet hast.
      </>
    ),
    previous:
      "Deine Auswahl vom letzten Mal ist schon eingetragen. Bitte prüfe sie.",
    permissions: "Rechte",
    allow: "Erlauben",
    deny: "Ablehnen",
    failed: "Das hat nicht geklappt",
    done: "Fertig. Du kannst dieses Fenster schließen.",
  },
};
