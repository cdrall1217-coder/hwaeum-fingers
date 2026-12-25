(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};
  const T = HF.theory;

  // 화면과 분리된 보이싱. 확정 자료는 data/test-voicings.js 를 교체한다.
  // 파일이 없으면 같은 테스트 표를 임시로 쓴다.
  const TEST = {
    "1": { p1: "sol", p2: "mi", p3: "do", bass: "do" },
    "2": { p1: "la", p2: "fa", p3: "re", bass: "re" },
    "3": { p1: "sol", p2: "mi", p3: "ti", bass: "mi" },
    "4": { p1: "la", p2: "fa", p3: "do", bass: "fa" },
    "5": { p1: "sol", p2: "re", p3: "ti", bass: "sol" },
    "6": { p1: "la", p2: "mi", p3: "do", bass: "la" },
    "57": { p1: "sol", p2: "fa", p3: "ti", bass: "sol" },
  };
  const source = HF.voicingSource;
  const external = source && source.chords;
  const HAND = source && source.replace && external ? external : Object.assign({}, TEST, external || {});
  const MELODY = ["p1", "p2", "p3"];

  function cloneVoicing(v) {
    const next = { p1: v.p1, p2: v.p2, p3: v.p3, bass: v.bass };
    if (v.midi && typeof v.midi === "object") {
      next.midi = {
        p1: v.midi.p1,
        p2: v.midi.p2,
        p3: v.midi.p3,
        bass: v.midi.bass,
      };
    }
    return next;
  }

  function midiTable(keyId) {
    const table = HF.keyVoicingMidi || {};
    return table[keyId] || table.C || {};
  }

  function designatedMidi(chordId, keyId) {
    const row = midiTable(keyId)[chordId];
    if (!row) return null;
    return { p1: row.p1, p2: row.p2, p3: row.p3 };
  }

  function midiFromSyllable(syllableId, keyId, nearMidi) {
    if (!syllableId) return null;
    const target = Number.isFinite(nearMidi) ? nearMidi : 64;
    let best = null;
    for (let octave = 2; octave <= 6; octave += 1) {
      const midi = T.midiFor(syllableId, keyId, octave);
      if (midi == null) continue;
      if (best == null || Math.abs(midi - target) < Math.abs(best - target)) best = midi;
    }
    return best;
  }

  // 손 보이싱이 없는 화음용. 3성부는 뿌리·3음·(7화음은 7음, 아니면 5음).
  function generated(chord) {
    const quality = T.QUALITIES[chord.quality];
    const root = T.DEGREE_PC[chord.degree];
    const intervals = quality.intervals.slice();
    let picked;
    if (intervals.length >= 4) {
      picked = [intervals[0], intervals[1], intervals[3]];
    } else {
      picked = intervals.slice(0, 3);
    }
    const tones = picked.map((i) => (root + i) % 12);
    const ordered = tones
      .map((pc) => ({ pc, rel: (pc - tones[0] + 12) % 12 }))
      .sort((a, b) => a.rel - b.rel);
    const low = ordered[0];
    const mid = ordered[Math.min(1, ordered.length - 1)];
    const high = ordered[ordered.length - 1];
    return {
      p1: T.spellPc(high.pc),
      p2: T.spellPc(mid.pc),
      p3: T.spellPc(low.pc),
      bass: T.spellPc(tones[0]),
    };
  }

  function forChord(chord, keyId) {
    const base = HAND[chord.id] ? cloneVoicing(HAND[chord.id]) : generated(chord);
    const midi = designatedMidi(chord.id, keyId || "C");
    if (midi) base.midi = midi;
    return base;
  }

  function factory(custom, keyId) {
    const map = {};
    T.allChords(custom).forEach((chord) => {
      map[chord.id] = forChord(chord, keyId);
    });
    return map;
  }

  function forKey(keyId, custom) {
    return factory(custom, keyId);
  }

  function ensureVoicing(voicing, chord, keyId) {
    const designated = forChord(chord, keyId);
    const next = cloneVoicing(voicing && voicing.p1 ? voicing : designated);
    if (!next.p1) next.p1 = designated.p1;
    if (!next.p2) next.p2 = designated.p2;
    if (!next.p3) next.p3 = designated.p3;
    if (!next.bass) next.bass = designated.bass;
    next.midi = next.midi || {};
    MELODY.forEach((part) => {
      if (Number.isFinite(Number(next.midi[part]))) {
        next.midi[part] = Number(next.midi[part]);
        return;
      }
      if (designated.midi && next[part] === designated[part]) {
        next.midi[part] = designated.midi[part];
        return;
      }
      next.midi[part] = midiFromSyllable(next[part], keyId, designated.midi && designated.midi[part]);
    });
    return next;
  }

  function retuneVoicing(voicing, chord, keyId) {
    const next = ensureVoicing(voicing, chord, keyId);
    const designated = forChord(chord, keyId);
    MELODY.forEach((part) => {
      if (designated.midi && next[part] === designated[part]) {
        next.midi[part] = designated.midi[part];
        return;
      }
      next.midi[part] = midiFromSyllable(next[part], keyId, next.midi[part]);
    });
    return next;
  }

  HF.voicings = {
    HAND,
    forChord,
    factory,
    forKey,
    ensureVoicing,
    retuneVoicing,
    midiFromSyllable,
    designatedMidi,
  };
})(typeof window !== "undefined" ? window : globalThis);
