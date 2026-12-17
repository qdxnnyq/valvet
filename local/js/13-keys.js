// ---------- Keyboard shortcuts: one list, rebindable ----------
// Every action shortcut is stored as text such as "Ctrl+K" or "?" under the
// valvet-keys pref. Other modules call keysMatch(id, event) so a changed key
// takes effect everywhere, and the Settings > Shortcuts tab edits that map.
// A cleared shortcut is stored as "", which turns the action's key off.
var KEYS_FIXED = [
  { keys: ["↑", "↓", "←", "→"], label: "Move between sidebar tabs", hint: "When a sidebar tab has focus" },
  { keys: ["Home", "End"], label: "First or last sidebar tab", hint: "When a sidebar tab has focus" },
  { keys: ["Enter", "Space"], label: "Open the selected tab, match, or control", hint: "Built-in button and list behaviour" },
  { keys: ["Esc"], label: "Close open panels or leave a search box", hint: "Also stops listening for a new shortcut" },
];

function keysDefs() {
  return [
    { id: "palette", label: "Command palette", hint: "Jump to a page, player, map, match, or setting", fixed: "Ctrl+K" },
    { id: "search", label: "Focus search", hint: "Put the cursor in the player search box", fixed: "/" },
    { id: "tabs", label: "Jump to a sidebar page", hint: "Press the digit of the page's position, 1 to 9", fixed: "Alt+1-9" },
    { id: "streamer", label: "Toggle streamer mode", hint: "Hide Riot IDs and notes on screen", fixed: "Ctrl+Shift+S" },
    { id: "help", label: "Shortcut help", hint: "Open or close the shortcut list", fixed: "?" },
  ];
}

function keysDefaults() {
  const out = {};
  for (const def of keysDefs()) out[def.id] = def.fixed;
  return out;
}

function keysMap() {
  const out = keysDefaults();
  try {
    const raw = JSON.parse(localStorage.getItem("valvet-keys") || "{}");
    if (raw && typeof raw === "object") {
      for (const id of Object.keys(out)) {
        if (typeof raw[id] === "string") out[id] = raw[id];
      }
    }
  } catch (error) {}
  return out;
}

function keysSave(map) {
  try { localStorage.setItem("valvet-keys", JSON.stringify(map)); } catch (error) {}
}

function keysParse(text) {
  const mods = { ctrl: false, shift: false, alt: false };
  const raw = String(text == null ? "" : text);
  if (!raw) return { mods, key: "" };
  const parts = raw.split("+");
  const key = parts.pop() || "";
  for (const part of parts) {
    if (part === "Ctrl" || part === "Control" || part === "Cmd") mods.ctrl = true;
    else if (part === "Shift") mods.shift = true;
    else if (part === "Alt") mods.alt = true;
  }
  return { mods, key };
}

function keysModText(mods) {
  const out = [];
  if (mods.ctrl) out.push("Ctrl");
  if (mods.shift) out.push("Shift");
  if (mods.alt) out.push("Alt");
  return out;
}

function keysTokens(text) {
  const p = keysParse(text);
  if (!p.key) return [];
  return keysModText(p.mods).concat([p.key === "1-9" ? "1–9" : p.key]);
}

function keysEventKey(event) {
  let key = event.key || "";
  if (key === " " || key === "Spacebar") return "Space";
  if (key === "Esc") return "Escape";
  if (key === "Add") return "+";
  if (key.length === 1) return /[a-z]/i.test(key) ? key.toUpperCase() : key;
  return key;
}

function keysIsTypedKey(key) {
  return /^[A-Z0-9]$/.test(key) || key.length > 1;
}

// keysMatchEvent checks one stored binding against a keydown event.
function keysMatchEvent(binding, event) {
  const p = keysParse(binding);
  if (!p.key) return false;
  const ctrl = !!(event.ctrlKey || event.metaKey);
  if (ctrl !== p.mods.ctrl || !!event.altKey !== p.mods.alt) return false;
  if (p.key === "1-9") {
    if (!!event.shiftKey !== p.mods.shift) return false;
    return /^(Digit|Numpad)[1-9]$/.test(event.code || "") || /^[1-9]$/.test(event.key || "");
  }
  const key = keysEventKey(event);
  if (key.toUpperCase() !== p.key.toUpperCase()) return false;
  // Letters, digits and named keys need Shift to match exactly. Symbols such
  // as ? and / already require Shift to type on most layouts, so either works.
  if (keysIsTypedKey(p.key)) {
    if (!!event.shiftKey !== p.mods.shift) return false;
  } else if (p.mods.shift && !event.shiftKey) {
    return false;
  }
  return true;
}

function keysMatch(id, event) {
  return keysMatchEvent(keysMap()[id], event);
}

// keysDigit returns 1-9 when the event is the "jump to page" shortcut.
function keysDigit(event) {
  const map = keysMap();
  if (!keysMatchEvent(map.tabs, event)) return 0;
  const p = keysParse(map.tabs);
  void p;
  const code = String(event.code || "").match(/^(?:Digit|Numpad)([1-9])$/);
  const key = String(event.key || "").match(/^[1-9]$/);
  return Number((code && code[1]) || (key && key[1]) || 0);
}

function keysCombo(event) {
  const key = keysEventKey(event);
  if (!key || key === "Escape" || key === "+") return "";
  if (["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Unidentified", "Process", "NumLock", "ScrollLock"].includes(key)) return "";
  // Modifier keys only make a shortcut together with a normal key.
  if (/^(Shift|Control|Alt|Meta)/.test(key) && key.length > 1) return "";
  const mods = { ctrl: !!(event.ctrlKey || event.metaKey), alt: !!event.altKey, shift: !!event.shiftKey && keysIsTypedKey(key) };
  const shown = keysModText(mods).concat([key]);
  return shown.join("+");
}

function keysPrint(binding) {
  const p = keysParse(binding);
  if (!p.key) return "Off";
  return keysModText(p.mods).concat([p.key === "1-9" ? "1–9" : p.key]).join(" + ");
}

var keysCapture = null;

function keysPaint() {
  const list = document.getElementById("keys-list");
  if (!list) return;
  const map = keysMap();
  const defs = keysDefs();
  list.replaceChildren();
  for (const def of defs) {
    const row = document.createElement("div");
    row.className = "key-row" + (keysCapture === def.id ? " recording" : "");
    row.dataset.keyId = def.id;
    const text = document.createElement("div");
    text.className = "key-text";
    const name = document.createElement("b");
    name.textContent = def.label;
    const hint = document.createElement("small");
    hint.textContent = keysCapture === def.id ? "Press the keys you want now. Esc cancels, Backspace turns it off." : def.hint;
    text.append(name, hint);
    const combo = document.createElement("span");
    combo.className = "key-combo";
    for (const token of keysTokens(map[def.id])) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      combo.append(kbd);
    }
    if (!keysTokens(map[def.id]).length) {
      const off = document.createElement("em");
      off.textContent = "Off";
      combo.append(off);
    }
    const change = document.createElement("button");
    change.type = "button";
    change.className = "tiny key-change";
    change.textContent = keysCapture === def.id ? "Listening…" : "Change";
    change.setAttribute("aria-label", "Change the shortcut for " + def.label);
    change.onclick = (event) => {
      event.stopPropagation();
      keysCapture = keysCapture === def.id ? null : def.id;
      keysSay(keysCapture ? "Press the keys for " + def.label + ". Esc cancels." : "");
      keysPaint();
    };
    row.onclick = () => {
      keysCapture = def.id;
      keysSay("Press the keys for " + def.label + ". Esc cancels.");
      keysPaint();
    };
    row.append(text, combo, change);
    list.append(row);
  }
  const fixedHead = document.createElement("div");
  fixedHead.className = "key-group";
  fixedHead.textContent = "Built-in keys";
  list.append(fixedHead);
  for (const item of KEYS_FIXED) {
    const row = document.createElement("div");
    row.className = "key-row fixed";
    const text = document.createElement("div");
    text.className = "key-text";
    const name = document.createElement("b");
    name.textContent = item.label;
    const hint = document.createElement("small");
    hint.textContent = item.hint;
    text.append(name, hint);
    const combo = document.createElement("span");
    combo.className = "key-combo";
    for (const token of item.keys) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      combo.append(kbd);
    }
    row.append(text, combo);
    list.append(row);
  }
  keysPaintHelp(map);
}

function keysSay(text) {
  const note = document.getElementById("keys-note");
  if (note) note.textContent = text || "";
}

// The help overlay opened with ? shows the current keys, not the defaults.
function keysPaintHelp(map) {
  const current = map || keysMap();
  for (const def of keysDefs()) {
    const row = document.querySelector('#shortcuts .shortcut-list [data-key-id="' + def.id + '"] dt');
    if (!row) continue;
    row.replaceChildren();
    for (const token of keysTokens(current[def.id])) {
      const kbd = document.createElement("kbd");
      kbd.textContent = token;
      row.append(kbd);
    }
    if (!keysTokens(current[def.id]).length) {
      const off = document.createElement("span");
      off.className = "key-off";
      off.textContent = "Off";
      row.append(off);
    }
  }
}

function keysOnCapture(event) {
  if (!keysCapture) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    keysCapture = null;
    keysSay("Cancelled.");
    keysPaint();
    return;
  }
  if (event.key === "Backspace" || event.key === "Delete") {
    event.preventDefault();
    event.stopImmediatePropagation();
    const map = keysMap();
    map[keysCapture] = "";
    keysSave(map);
    keysSay("Shortcut turned off.");
    keysCapture = null;
    keysPaint();
    return;
  }
  if (event.key === "Tab") return;
  const combo = keysCombo(event);
  if (!combo) {
    // Modifier on its own: let the browser keep waiting for the main key.
    if (event.key && event.key.length > 1 && /^(Shift|Control|Alt|Meta)/.test(event.key)) event.preventDefault();
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  const id = keysCapture;
  const map = keysMap();
  const clash = keysDefs().find((def) => def.id !== id && map[def.id] && keysSameBinding(map[def.id], combo));
  if (clash) {
    keysCapture = null;
    keysSay("Already used by " + clash.label + ". Pick another key, or change that one first.");
    keysPaint();
    return;
  }
  map[id] = combo;
  keysSave(map);
  const def = keysDefs().find((d) => d.id === id);
  keysSay((def ? def.label : "Shortcut") + " is now " + keysPrint(combo) + ".");
  keysCapture = null;
  keysPaint();
}

function keysSameBinding(a, b) {
  const pa = keysParse(a), pb = keysParse(b);
  return pa.key.toUpperCase() === pb.key.toUpperCase() && pa.mods.ctrl === pb.mods.ctrl && pa.mods.shift === pb.mods.shift && pa.mods.alt === pb.mods.alt;
}

function keysInit() {
  keysPaint();
  // Capture listener runs before the normal shortcut handlers so a key that
  // is being recorded never also fires its old action.
  document.addEventListener("keydown", keysOnCapture, true);
  const reset = document.getElementById("keys-reset");
  if (reset) reset.onclick = () => {
    try { localStorage.removeItem("valvet-keys"); } catch (error) {}
    keysCapture = null;
    keysSay("Shortcuts are back to their defaults.");
    keysPaint();
  };
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", keysInit);
  else keysInit();
}
