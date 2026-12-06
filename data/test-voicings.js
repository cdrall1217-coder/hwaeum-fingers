(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  // 테스트 보이싱. 연구팀 확정본이 아니다.
  // 이 파일의 chords만 바꾸면 기본 보이싱이 바뀐다.
  // 계이름 id: do di re me mi fa fi sol le la te ti
  // replace가 true이면 아래 chords만 쓰고, false이면 앱의 임시 생성 규칙과 합친다.
  HF.voicingSource = {
    status: "test",
    replace: false,
    chords: {
      "1": { p1: "sol", p2: "mi", p3: "do", bass: "do" },
      "2": { p1: "la", p2: "fa", p3: "re", bass: "re" },
      "3": { p1: "sol", p2: "mi", p3: "ti", bass: "mi" },
      "4": { p1: "la", p2: "fa", p3: "do", bass: "fa" },
      "5": { p1: "sol", p2: "re", p3: "ti", bass: "sol" },
      "6": { p1: "la", p2: "mi", p3: "do", bass: "la" },
      "57": { p1: "sol", p2: "fa", p3: "ti", bass: "sol" },
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
