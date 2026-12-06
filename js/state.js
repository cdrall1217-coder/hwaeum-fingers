(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};
  const KEY = "hwaeum-fingers-v1";

  let state = null;

  function defaults() {
    const core = HF.presets.byId("core");
    return {
      version: 1,
      mode: core.openIn,
      layout: ["p1", "p2", "p3", "bass"],
      showBass: false,
      enabledChordIds: core.enabledChordIds.slice(),
      customChords: [],
      voicings: structuredClone(core.voicings),
      currentChordId: core.progression[0].chordId,
      key: core.key,
      octave: core.octave,
      partOctaves: { p1: 0, p2: 0, p3: 0, bass: -1 },
      pronunciation: "우",
      soundOnChange: false,
      autoVoices: { p1: false, p2: false, p3: false, bass: false },
      metronome: true,
      volume: 0.85,
      timeSignature: core.timeSignature.slice(),
      bpm: core.bpm,
      countIn: core.countIn,
      countInBars: core.countInBars,
      loop: core.loop,
      progression: structuredClone(core.progression),
      userPresets: [],
      activePresetId: "core",
    };
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) { /* private mode */ }
  }

  function sanitize() {
    const base = defaults();
    const chords = HF.theory.allChords(state.customChords);
    const ids = new Set(chords.map((c) => c.id));
    state.enabledChordIds = (state.enabledChordIds || []).filter((id) => ids.has(id));
    if (!state.enabledChordIds.length) state.enabledChordIds = base.enabledChordIds.slice();
    state.voicings = state.voicings || {};
    chords.forEach((chord) => {
      const v = state.voicings[chord.id];
      if (!v || !v.p1 || !v.p2 || !v.p3 || !v.bass) {
        state.voicings[chord.id] = HF.voicings.forChord(chord);
      }
    });
    state.progression = (state.progression || []).filter((ev) => ev && ids.has(ev.chordId));
    if (!ids.has(state.currentChordId)) {
      state.currentChordId = (state.progression[0] && state.progression[0].chordId) || state.enabledChordIds[0];
    }
    const parts = ["p1", "p2", "p3", "bass"];
    const layout = Array.isArray(state.layout) ? state.layout.slice() : [];
    if (layout.length !== 4 || parts.some((id) => layout.indexOf(id) === -1)) {
      state.layout = parts.slice();
    }
    state.partOctaves = Object.assign({ p1: 0, p2: 0, p3: 0, bass: -1 }, state.partOctaves || {});
    state.autoVoices = Object.assign({ p1: false, p2: false, p3: false, bass: false }, state.autoVoices || {});
    if (!Array.isArray(state.timeSignature) || state.timeSignature.length < 2) state.timeSignature = [4, 4];
    if (!Array.isArray(state.userPresets)) state.userPresets = [];
    if (state.mode !== "auto" && state.mode !== "manual") state.mode = "manual";
    if (!HF.theory.PRONUNCIATIONS.includes(state.pronunciation)) state.pronunciation = "우";
    if (!HF.theory.KEYS.some((k) => k.id === state.key)) state.key = "C";
    state.octave = Math.max(2, Math.min(6, Number(state.octave) || 4));
    ["p1", "p2", "p3", "bass"].forEach((id) => {
      const fallback = id === "bass" ? -1 : 0;
      const n = Number(state.partOctaves[id]);
      const value = Number.isFinite(n) ? n : fallback;
      state.partOctaves[id] = Math.max(-2, Math.min(2, value));
    });
  }

  function load() {
    state = defaults();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state = Object.assign(defaults(), parsed);
          state.partOctaves = Object.assign(defaults().partOctaves, parsed.partOctaves || {});
          state.autoVoices = Object.assign(defaults().autoVoices, parsed.autoVoices || {});
          state.voicings = Object.assign(defaults().voicings, parsed.voicings || {});
          state.timeSignature = parsed.timeSignature || defaults().timeSignature;
          state.layout = parsed.layout || defaults().layout;
          state.enabledChordIds = parsed.enabledChordIds || defaults().enabledChordIds;
          state.progression = parsed.progression || defaults().progression;
          state.customChords = parsed.customChords || [];
          state.userPresets = parsed.userPresets || [];
        }
      }
    } catch (e) {
      state = defaults();
    }
    sanitize();
    return state;
  }

  function update(fn, opts) {
    fn(state);
    if (!opts || opts.persist !== false) save();
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    state = defaults();
    save();
    return state;
  }

  function get() {
    return state;
  }

  HF.runtime = {
    playing: false,
    countingIn: false,
    beatInBar: -1,
    progIndex: 0,
    eventBeat: 0,
    eventBeats: 1,
    drawer: false,
    drawerTab: "parts",
    voicingChordId: null,
    scrolledIndex: -1,
    spokenId: null,
  };

  HF.state = { load, save, update, reset, get };
})(typeof window !== "undefined" ? window : globalThis);
