(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  let seq = 0;
  function ev(chordId, measures, beats, section) {
    seq += 1;
    return {
      id: "ev" + seq,
      chordId,
      measures,
      beats: beats || 0,
      section: section || "",
    };
  }

  function pack(partial) {
    return {
      kind: "cycle",
      openIn: "manual",
      key: "C",
      octave: 4,
      timeSignature: [4, 4],
      bpm: 80,
      countIn: true,
      countInBars: 1,
      loop: true,
      metronome: true,
      showBass: false,
      customChords: [],
      voicings: HF.voicings.factory(),
      enabledChordIds: ["1", "2", "3", "4", "5", "6", "57"],
      progression: [],
      ...partial,
    };
  }

  const builtin = [
    pack({
      id: "core",
      kind: "cycle",
      title: "기본 화음",
      openIn: "manual",
      bpm: 80,
      enabledChordIds: ["1", "2", "3", "4", "5", "6", "57"],
      progression: [
        ev("1", 1, 0, ""),
        ev("2", 1, 0, ""),
        ev("3", 1, 0, ""),
        ev("4", 1, 0, ""),
        ev("5", 1, 0, ""),
        ev("6", 1, 0, ""),
        ev("57", 1, 0, ""),
      ],
    }),
    pack({
      id: "cycle-1451",
      kind: "cycle",
      title: "1–4–5–1",
      openIn: "auto",
      bpm: 84,
      enabledChordIds: ["1", "4", "5"],
      progression: [
        ev("1", 1, 0, ""),
        ev("4", 1, 0, ""),
        ev("5", 1, 0, ""),
        ev("1", 1, 0, ""),
      ],
    }),
    pack({
      id: "cycle-1645",
      kind: "cycle",
      title: "1–6–4–5",
      openIn: "auto",
      bpm: 84,
      enabledChordIds: ["1", "6", "4", "5"],
      progression: [
        ev("1", 1, 0, ""),
        ev("6", 1, 0, ""),
        ev("4", 1, 0, ""),
        ev("5", 1, 0, ""),
      ],
    }),
    pack({
      id: "waltz",
      kind: "cycle",
      title: "3박 순환",
      openIn: "auto",
      timeSignature: [3, 4],
      bpm: 96,
      enabledChordIds: ["1", "4", "5"],
      progression: [
        ev("1", 1, 0, ""),
        ev("4", 1, 0, ""),
        ev("5", 1, 0, ""),
        ev("1", 1, 0, ""),
      ],
    }),
  ];

  const catalog = (root.HF && root.HF.songCatalog) || {};
  const songs = Array.isArray(catalog) ? catalog : (catalog.songs || []);
  songs.forEach((song) => {
    if (!song || !song.id) return;
    if (builtin.some((item) => item.id === song.id)) return;
    if (typeof song.progression === "string" && HF.songs) builtin.push(HF.songs.prepare(song));
    else builtin.push(pack(song));
  });

  function byId(id) {
    return builtin.find((p) => p.id === id) || null;
  }

  HF.presets = { builtin, byId, pack };
})(typeof window !== "undefined" ? window : globalThis);
