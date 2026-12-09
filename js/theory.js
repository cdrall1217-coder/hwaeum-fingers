(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  const SYLLABLES = [
    { id: "do", pc: 0, label: "도" },
    { id: "di", pc: 1, label: "도♯" },
    { id: "re", pc: 2, label: "레" },
    { id: "me", pc: 3, label: "미♭" },
    { id: "mi", pc: 4, label: "미" },
    { id: "fa", pc: 5, label: "파" },
    { id: "fi", pc: 6, label: "파♯" },
    { id: "sol", pc: 7, label: "솔" },
    { id: "le", pc: 8, label: "라♭" },
    { id: "la", pc: 9, label: "라" },
    { id: "te", pc: 10, label: "시♭" },
    { id: "ti", pc: 11, label: "시" },
  ];

  const SYLLABLE_BY_ID = Object.create(null);
  SYLLABLES.forEach((s) => { SYLLABLE_BY_ID[s.id] = s; });

  const PC_TO_SYLLABLE = ["do", "di", "re", "me", "mi", "fa", "fi", "sol", "le", "la", "te", "ti"];

  const KEYS = [
    { id: "C", label: "C", name: "다장조", pc: 0 },
    { id: "Db", label: "D♭", name: "내림라장조", pc: 1 },
    { id: "D", label: "D", name: "라장조", pc: 2 },
    { id: "Eb", label: "E♭", name: "내림마장조", pc: 3 },
    { id: "E", label: "E", name: "마장조", pc: 4 },
    { id: "F", label: "F", name: "바장조", pc: 5 },
    { id: "F#", label: "F♯", name: "올림바장조", pc: 6 },
    { id: "G", label: "G", name: "사장조", pc: 7 },
    { id: "Ab", label: "A♭", name: "내림가장조", pc: 8 },
    { id: "A", label: "A", name: "가장조", pc: 9 },
    { id: "Bb", label: "B♭", name: "내림나장조", pc: 10 },
    { id: "B", label: "B", name: "나장조", pc: 11 },
  ];

  const KEY_BY_ID = Object.create(null);
  KEYS.forEach((k) => { KEY_BY_ID[k.id] = k; });

  // 으뜸음(도)에서 셈. 장음계 음도.
  const DEGREE_PC = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };

  // 화음 종류. 보이싱은 여기 두지 않는다.
  const QUALITIES = {
    maj: { id: "maj", name: "장", intervals: [0, 4, 7] },
    min: { id: "min", name: "단", intervals: [0, 3, 7] },
    dim: { id: "dim", name: "감", intervals: [0, 3, 6] },
    "7": { id: "7", name: "7", intervals: [0, 4, 7, 10] },
    maj7: { id: "maj7", name: "장7", intervals: [0, 4, 7, 11] },
    min7: { id: "min7", name: "단7", intervals: [0, 3, 7, 10] },
  };

  const ADDABLE_QUALITIES = ["maj", "min", "7", "maj7", "min7", "dim"];

  const DIATONIC_QUALITY = { 1: "maj", 2: "min", 3: "min", 4: "maj", 5: "maj", 6: "min", 7: "dim" };

  function chordIdentity(degree, quality) {
    const bare = DIATONIC_QUALITY[degree] === quality;
    let id;
    let mark = "";
    if (bare && quality === "dim") {
      id = String(degree);
      mark = "°";
    } else if (bare) {
      id = String(degree);
    } else if (quality === "maj") {
      id = degree + "maj";
      mark = "장";
    } else if (quality === "min") {
      id = degree + "m";
      mark = "m";
    } else if (quality === "7") {
      id = degree + "7";
      mark = "7";
    } else if (quality === "maj7") {
      id = degree + "M7";
      mark = "△7";
    } else if (quality === "min7") {
      id = degree + "m7";
      mark = "m7";
    } else if (quality === "dim") {
      id = degree + "dim";
      mark = "°";
    } else {
      id = degree + quality;
      mark = quality;
    }
    return {
      id,
      degree,
      quality,
      main: String(degree),
      mark,
    };
  }

  function builtinChord(degree, quality) {
    return chordIdentity(degree, quality);
  }

  const BUILTIN = [
    builtinChord(1, "maj"),
    builtinChord(2, "min"),
    builtinChord(3, "min"),
    builtinChord(4, "maj"),
    builtinChord(5, "maj"),
    builtinChord(6, "min"),
    builtinChord(7, "dim"),
    builtinChord(1, "min"),
    builtinChord(4, "min"),
    builtinChord(5, "min"),
    builtinChord(1, "7"),
    builtinChord(4, "7"),
    builtinChord(5, "7"),
    builtinChord(6, "7"),
    builtinChord(1, "maj7"),
    builtinChord(4, "maj7"),
    builtinChord(1, "min7"),
    builtinChord(2, "min7"),
    builtinChord(3, "min7"),
    builtinChord(6, "min7"),
  ];

  const CHORD_GROUPS = [
    { label: "3화음", ids: ["1", "2", "3", "4", "5", "6", "7", "1m", "4m", "5m"] },
    { label: "7화음", ids: ["17", "47", "57", "67"] },
    { label: "장7·단7", ids: ["1M7", "4M7", "1m7", "2m7", "3m7", "6m7"] },
  ];

  const PARTS = [
    { id: "p1", name: "파트1", color: "#C62828", ink: "#FFFFFF" },
    { id: "p2", name: "파트2", color: "#F5B400", ink: "#1A1203" },
    { id: "p3", name: "파트3", color: "#1565C0", ink: "#FFFFFF" },
    { id: "bass", name: "베이스", color: "#6A1B9A", ink: "#FFFFFF" },
  ];

  const PART_BY_ID = Object.create(null);
  PARTS.forEach((p) => { PART_BY_ID[p.id] = p; });

  const PRONUNCIATIONS = ["우", "두", "닷", "바"];

  const METERS = [
    { label: "2/4", beats: 2, unit: 4 },
    { label: "3/4", beats: 3, unit: 4 },
    { label: "4/4", beats: 4, unit: 4 },
    { label: "6/8", beats: 6, unit: 8 },
  ];

  function syllableById(id) {
    return SYLLABLE_BY_ID[id] || null;
  }

  function syllableLabel(id) {
    const s = SYLLABLE_BY_ID[id];
    return s ? s.label : "–";
  }

  function spellPc(pc) {
    const n = ((pc % 12) + 12) % 12;
    return PC_TO_SYLLABLE[n];
  }

  function keyById(id) {
    return KEY_BY_ID[id] || KEYS[0];
  }

  function midiFor(syllableId, keyId, octave) {
    const syl = SYLLABLE_BY_ID[syllableId];
    if (!syl) return null;
    const key = keyById(keyId);
    return (octave + 1) * 12 + key.pc + syl.pc;
  }

  function allChords(custom) {
    return BUILTIN.concat(custom || []);
  }

  function chordById(id, custom) {
    return allChords(custom).find((c) => c.id === id) || null;
  }

  HF.theory = {
    SYLLABLES,
    KEYS,
    QUALITIES,
    ADDABLE_QUALITIES,
    DEGREE_PC,
    BUILTIN,
    CHORD_GROUPS,
    PARTS,
    PART_BY_ID,
    PRONUNCIATIONS,
    METERS,
    chordIdentity,
    syllableById,
    syllableLabel,
    spellPc,
    keyById,
    midiFor,
    allChords,
    chordById,
  };
})(typeof window !== "undefined" ? window : globalThis);
