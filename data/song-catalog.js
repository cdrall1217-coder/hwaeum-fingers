(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  // 교재 수록곡은 이 목록에 추가한다. 지금은 테스트 진행만 둔다.
  // 각 곡: id, title, kind, key, timeSignature, bpm, enabledChordIds, progression
  // progression 항목: chordId, measures, beats, section
  HF.songCatalog = [
    {
      id: "test-song",
      kind: "song",
      title: "테스트 곡",
      openIn: "auto",
      key: "C",
      octave: 4,
      timeSignature: [4, 4],
      bpm: 76,
      countIn: true,
      countInBars: 1,
      loop: true,
      metronome: true,
      enabledChordIds: ["1", "6", "4", "5", "57", "2m7"],
      progression: [
        { id: "ts-a1", chordId: "1", measures: 1, beats: 0, section: "A" },
        { id: "ts-a2", chordId: "6", measures: 1, beats: 0, section: "" },
        { id: "ts-a3", chordId: "4", measures: 1, beats: 0, section: "" },
        { id: "ts-a4", chordId: "5", measures: 1, beats: 0, section: "" },
        { id: "ts-a5", chordId: "1", measures: 1, beats: 0, section: "" },
        { id: "ts-a6", chordId: "6", measures: 1, beats: 0, section: "" },
        { id: "ts-a7", chordId: "4", measures: 1, beats: 0, section: "" },
        { id: "ts-a8", chordId: "57", measures: 1, beats: 0, section: "" },
        { id: "ts-b1", chordId: "4", measures: 2, beats: 0, section: "B" },
        { id: "ts-b2", chordId: "1", measures: 2, beats: 0, section: "" },
        { id: "ts-b3", chordId: "2m7", measures: 1, beats: 0, section: "" },
        { id: "ts-b4", chordId: "57", measures: 1, beats: 0, section: "" },
        { id: "ts-b5", chordId: "1", measures: 2, beats: 0, section: "" },
      ],
    },
  ];
})(typeof window !== "undefined" ? window : globalThis);
