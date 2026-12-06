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

  function cloneVoicing(v) {
    return { p1: v.p1, p2: v.p2, p3: v.p3, bass: v.bass };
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

  function forChord(chord) {
    if (HAND[chord.id]) return cloneVoicing(HAND[chord.id]);
    return generated(chord);
  }

  function factory(custom) {
    const map = {};
    T.allChords(custom).forEach((chord) => {
      map[chord.id] = forChord(chord);
    });
    return map;
  }

  HF.voicings = { HAND, forChord, factory };
})(typeof window !== "undefined" ? window : globalThis);
