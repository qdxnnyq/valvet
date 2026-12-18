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
var keysSayTimer = null;

function keysKbd(token) {
  const kbd = document.createElement("kbd");
  kbd.textContent = token;
  return kbd;
}

function keysPaint() {
  const list = document.getElementById("keys-list");
  if (!list) return;
  const map = keysMap();
  const defaults = keysDefaults();
  const defs = keysDefs();
  list.replaceChildren();
  for (const def of defs) {
    const recording = keysCapture === def.id;
    const changed = map[def.id] !== defaults[def.id];
    const row = document.createElement("div");
    row.className = "key-row" + (recording ? " recording" : "") + (changed ? " changed" : "");
    row.dataset.keyId = def.id;
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", def.label);
    const text = document.createElement("div");
    text.className = "key-text";
    const name = document.createElement("b");
    name.textContent = def.label;
    const hint = document.createElement("small");
    hint.textContent = recording ? "Listening for keys…" : def.hint;
    text.append(name, hint);
    const combo = document.createElement("span");
    combo.className = "key-combo" + (recording ? " dim" : "");
    for (const token of keysTokens(map[def.id])) {
      combo.append(keysKbd(token));
    }
    if (!keysTokens(map[def.id]).length) {
      const off = document.createElement("em");
      off.textContent = "Off";
      combo.append(off);
    }
    const actions = document.createElement("span");
    actions.className = "key-actions";
    if (recording) {
      const waiting = document.createElement("button");
      waiting.type = "button";
      waiting.className = "tiny key-change listening";
      waiting.textContent = "Listening…";
      waiting.disabled = true;
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "tiny key-cancel";
      cancel.textContent = "Cancel";
      cancel.setAttribute("aria-label", "Cancel changing " + def.label);
      cancel.onclick = (event) => {
        event.stopPropagation();
        keysCancel(true);
      };
      actions.append(waiting, cancel);
    } else {
      if (changed) {
        const reset = document.createElement("button");
        reset.type = "button";
        reset.className = "tiny key-reset";
        reset.textContent = "Reset";
        reset.title = def.fixed;
        reset.setAttribute("aria-label", "Reset the shortcut for " + def.label);
        reset.onclick = (event) => {
          event.stopPropagation();
          keysResetOne(def.id);
        };
        actions.append(reset);
      }
      const change = document.createElement("button");
      change.type = "button";
      change.className = "tiny key-change";
      change.textContent = "Change";
      change.setAttribute("aria-label", "Change the shortcut for " + def.label);
      change.onclick = (event) => {
        event.stopPropagation();
        if (keysCapture === def.id) keysCancel(true);
        else keysStart(def.id);
      };
      actions.append(change);
    }
    row.onclick = () => {
      // Clicking anywhere on the row starts listening; clicking it again cancels.
      if (keysCapture === def.id) keysCancel(true);
      else keysStart(def.id);
    };
    row.append(text, combo, actions);
    if (recording) {
      const live = document.createElement("div");
      live.className = "key-live";
      const prompts = document.createElement("span");
      prompts.className = "key-live-prompts";
      prompts.append(document.createTextNode("Press the keys you want"));
      const esc = document.createElement("span");
      esc.className = "key-live-hint";
      esc.append(keysKbd("Esc"), document.createTextNode(" cancel"));
      const back = document.createElement("span");
      back.className = "key-live-hint";
      back.append(keysKbd("Backspace"), document.createTextNode(" turn off"));
      prompts.append(esc, back);
      const off = document.createElement("button");
      off.type = "button";
      off.className = "tiny key-off";
      off.textContent = "Turn off";
      off.setAttribute("aria-label", "Turn off the shortcut for " + def.label);
      off.onclick = (event) => {
        event.stopPropagation();
        keysTurnOff(def.id);
      };
      live.append(prompts, off);
      row.append(live);
    }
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

// keysSay writes the status line under the list. tone adds a colour class
// (ok / warn / calm); plain success notes fade out on their own.
function keysSay(text, tone) {
  const note = document.getElementById("keys-note");
  if (!note) return;
  note.textContent = text || "";
  note.className = "sub keys-note" + (tone ? " " + tone : "");
  if (keysSayTimer) { clearTimeout(keysSayTimer); keysSayTimer = null; }
  if (text && tone === "ok") {
    keysSayTimer = setTimeout(() => {
      if (note.textContent === text) {
        note.textContent = "";
        note.className = "sub keys-note";
      }
    }, 6000);
  }
}

function keysDef(id) {
  return keysDefs().find((item) => item.id === id) || null;
}

function keysStart(id) {
  const def = keysDef(id);
  if (!def) return;
  keysCapture = id;
  keysSay("Press the keys for " + def.label + ". Esc cancels.");
  keysPaint();
  const row = document.querySelector('#keys-list .key-row[data-key-id="' + id + '"]');
  if (row && row.scrollIntoView) {
    try { row.scrollIntoView({ block: "nearest" }); } catch (error) {}
  }
}

function keysCancel(announce) {
  if (!keysCapture) return;
  keysCapture = null;
  if (announce) keysSay("Cancelled.", "calm");
  keysPaint();
}

function keysTurnOff(id) {
  const def = keysDef(id);
  if (!def) return;
  const map = keysMap();
  map[id] = "";
  keysSave(map);
  keysCapture = null;
  keysSay("Shortcut turned off.", "ok");
  keysPaint();
}

function keysResetOne(id) {
  const def = keysDef(id);
  if (!def) return;
  const map = keysMap();
  map[id] = def.fixed;
  keysSave(map);
  keysCapture = null;
  keysSay(def.label + " is back to " + keysPrint(def.fixed) + ".", "ok");
  keysPaint();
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
    keysCancel(true);
    return;
  }
  if (event.key === "Backspace" || event.key === "Delete") {
    event.preventDefault();
    event.stopImmediatePropagation();
    keysTurnOff(keysCapture);
    return;
  }
  if (event.key === "Tab") return;
  const combo = keysCombo(event);
  if (!combo) {
    // Modifier on its own: keep listening for the main key.
    if (event.key && event.key.length > 1 && /^(Shift|Control|Alt|Meta)/.test(event.key)) event.preventDefault();
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  const id = keysCapture;
  const map = keysMap();
  const clash = keysDefs().find((def) => def.id !== id && map[def.id] && keysSameBinding(map[def.id], combo));
  if (clash) {
    // Stay in listening mode so the next combo can be tried straight away.
    keysSay("Already used by " + clash.label + ". Try another key, or press Esc to cancel.", "warn");
    keysPaint();
    const row = document.querySelector('#keys-list .key-row[data-key-id="' + id + '"]');
    if (row) {
      row.classList.add("clash");
      setTimeout(() => row.classList.remove("clash"), 700);
    }
    return;
  }
  map[id] = combo;
  keysSave(map);
  const def = keysDef(id);
  keysCapture = null;
  keysSay((def ? def.label : "Shortcut") + " is now " + keysPrint(combo) + ".", "ok");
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
    keysSay("Shortcuts are back to their defaults.", "ok");
    keysPaint();
  };
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", keysInit);
  else keysInit();
}
