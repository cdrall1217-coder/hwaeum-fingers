(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  const ICONS = {
    menu: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 7h16v2H4V7zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>',
    listen: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9h3.5L12 5v14l-4.5-4H4V9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9.5a3.5 3.5 0 010 5"/></svg>',
    full: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/></svg>',
    exitfull: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M9 5v4H5M15 5v4h4M9 19v-4H5M15 19v-4h4"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  const TABS = [
    ["parts", "파트"],
    ["chords", "화음"],
    ["voicing", "보이싱"],
    ["playback", "재생"],
  ];

  function catalog() {
    return HF.songCatalog || { grades: [], difficulties: [], songs: [] };
  }

  function blankPresetQuery() {
    return { difficulty: "", grade: "", publisher: "", q: "" };
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        const value = attrs[key];
        if (value == null || value === false) return;
        if (key === "class") node.className = value;
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    const list = Array.isArray(children) ? children : (children == null ? [] : [children]);
    list.forEach((child) => {
      if (child == null || child === false) return;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function icon(name) {
    const span = el("span", { class: "ico" });
    span.innerHTML = ICONS[name];
    return span;
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function state() {
    return HF.state.get();
  }

  function visibleParts(s) {
    return HF.state.visibleParts(s);
  }

  function stageSyllable(s, partId) {
    if (!s.currentChordId) return "";
    const voicing = s.voicings[s.currentChordId] || {};
    return HF.theory.syllableLabel(voicing[partId]);
  }

  function partMidi(s, partId, chordId) {
    const id = chordId || s.currentChordId;
    if (!id) return null;
    const voicing = s.voicings[id] || {};
    const syllableId = voicing[partId];
    if (!syllableId) return null;
    const stored = voicing.midi && voicing.midi[partId];
    if (Number.isFinite(Number(stored))) return Number(stored);
    const octave = s.octave + ((s.partOctaves && s.partOctaves[partId]) || 0);
    return HF.theory.midiFor(syllableId, s.key, octave);
  }

  function nextPreviewChordId(s) {
    if (s.mode !== "auto") return "";
    const progression = s.progression || [];
    const start = Math.max(0, Number(HF.runtime.progIndex) || 0);
    for (let i = start + 1; i < progression.length; i += 1) {
      const ev = progression[i];
      if (ev && ev.chordId) return ev.chordId;
    }
    return "";
  }

  function nextSyllableLabel(s, partId) {
    const chordId = nextPreviewChordId(s);
    if (!chordId) return "";
    const voicing = s.voicings[chordId] || {};
    return HF.theory.syllableLabel(voicing[partId]);
  }

  function applyNextPitch(node, s, partId, bounds) {
    if (!node) return;
    const chordId = nextPreviewChordId(s);
    const midi = chordId ? partMidi(s, partId, chordId) : null;
    const place = pitchPlace(midi, bounds || pitchBounds(s));
    node.style.setProperty("--next-pitch-place", String(place));
    if (midi == null) node.removeAttribute("data-midi");
    else node.setAttribute("data-midi", String(midi));
  }

  function pitchBounds(s) {
    let min = Infinity;
    let max = -Infinity;
    const parts = ["p1", "p2", "p3", "bass"];
    Object.keys(s.voicings || {}).forEach((chordId) => {
      parts.forEach((partId) => {
        const midi = partMidi(s, partId, chordId);
        if (midi == null) return;
        if (midi < min) min = midi;
        if (midi > max) max = midi;
      });
    });
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 60, max: 72 };
    return { min, max };
  }

  function pitchPlace(midi, bounds) {
    if (midi == null || !bounds || bounds.max <= bounds.min) return 0.5;
    return (bounds.max - midi) / (bounds.max - bounds.min);
  }

  function applySyllablePitch(node, s, partId, bounds) {
    if (!node) return;
    const midi = partMidi(s, partId);
    const place = pitchPlace(midi, bounds || pitchBounds(s));
    node.style.setProperty("--pitch-place", String(place));
    if (midi == null) node.removeAttribute("data-midi");
    else node.setAttribute("data-midi", String(midi));
  }

  function enabledChords(s) {
    const want = new Set(s.enabledChordIds);
    return HF.theory.allChords(s.customChords).filter((chord) => want.has(chord.id));
  }

  function chordPlain(chord) {
    if (!chord) return "–";
    if (chord.mark === "7") return chord.main + "⁷";
    if (chord.mark === "°") return chord.main + "°";
    if (chord.mark === "△7") return chord.main + "△⁷";
    if (chord.mark === "m7") return chord.main + "m⁷";
    return chord.main + (chord.mark || "");
  }

  function fillChord(node, chord) {
    node.replaceChildren();
    if (!chord) {
      node.textContent = "–";
      return;
    }
    node.append(el("span", { class: "c-main" }, chord.main));
    if (chord.mark) node.append(el("sup", { class: "c-mark" }, chord.mark));
  }

  function sectionName() {
    const s = state();
    if (s.mode !== "auto") return "";
    let name = "";
    const last = Math.min(HF.runtime.progIndex, s.progression.length - 1);
    for (let i = 0; i <= last; i += 1) {
      if (s.progression[i] && s.progression[i].section) name = s.progression[i].section;
    }
    return name;
  }

  function edit(fn) {
    HF.state.update((s) => {
      fn(s);
      s.activePresetId = null;
    });
  }

  function currentVoicingId(s) {
    const id = HF.runtime.voicingChordId;
    if (id && HF.theory.chordById(id, s.customChords)) return id;
    return s.currentChordId || s.enabledChordIds[0];
  }

  function switchBtn(on, attrs) {
    return el("button", Object.assign({
      type: "button",
      class: "switch" + (on ? " on" : ""),
      "aria-pressed": on ? "true" : "false",
    }, attrs));
  }

  function settingRow(label, control) {
    return el("div", { class: "set-row" }, [el("span", { class: "set-label" }, label), control]);
  }

  function stepper(value, minusAttrs, plusAttrs) {
    return el("div", { class: "stepper" }, [
      el("button", Object.assign({ type: "button", class: "step" }, minusAttrs), "−"),
      el("span", { class: "step-val" }, String(value)),
      el("button", Object.assign({ type: "button", class: "step" }, plusAttrs), "+"),
    ]);
  }

  function renderStage() {
    const s = state();
    const stage = document.getElementById("stage");
    const parts = visibleParts(s);
    stage.dataset.count = String(parts.length);
    stage.replaceChildren();
    const bounds = pitchBounds(s);
    parts.forEach((id) => {
      const part = HF.theory.PART_BY_ID[id];
      const label = stageSyllable(s, id);
      const btn = el("button", {
        type: "button",
        class: "part",
        "data-action": "hear-part",
        "data-part": id,
      });
      btn.style.background = part.color;
      btn.style.color = part.ink;
      const nextLabel = nextSyllableLabel(s, id);
      const syllable = el("span", { class: "syllable" + (label.length > 1 ? " long" : "") }, [
        el("span", { class: "syllable-name" }, label),
        el("span", {
          class: "syllable-next" + (nextLabel ? "" : " is-empty"),
          "aria-hidden": "true",
        }, nextLabel),
      ]);
      applySyllablePitch(syllable, s, id, bounds);
      applyNextPitch(syllable.querySelector(".syllable-next"), s, id, bounds);
      btn.append(
        el("span", { class: "part-name" }, part.name),
        syllable,
      );
      stage.append(btn);
    });
  }

  function chordButton(chord, currentId) {
    const btn = el("button", {
      type: "button",
      class: "chord-btn" + (chord.id === currentId ? " is-on" : ""),
      "data-action": "select-chord",
      "data-id": chord.id,
    });
    fillChord(btn, chord);
    return btn;
  }

  function eventDuration(ev, beatsPerBar) {
    const measures = Math.max(0, Number(ev && ev.measures) || 0);
    const beats = Math.max(0, Number(ev && ev.beats) || 0);
    return measures * beatsPerBar + beats;
  }

  function groupProgressionMeasures(progression, beatsPerBar) {
    const bar = Math.max(1, Number(beatsPerBar) || 4);
    const measures = [];
    let current = null;

    function finishMeasure() {
      if (current && current.segments.length) measures.push(current);
      current = null;
    }

    (progression || []).forEach((ev, index) => {
      if (!ev) return;
      let remain = eventDuration(ev, bar);
      if (!(remain > 0)) return;
      let consumed = 0;
      while (remain > 1e-9) {
        if (!current) current = { segments: [], filled: 0 };
        const take = Math.min(remain, bar - current.filled);
        current.segments.push({
          index,
          ev,
          beats: take,
          eventOffset: consumed,
        });
        current.filled += take;
        remain -= take;
        consumed += take;
        if (current.filled >= bar - 1e-9) finishMeasure();
      }
    });
    finishMeasure();
    return measures;
  }

  function chip(segment, s, measureBeats) {
    const ev = segment.ev;
    const chord = HF.theory.chordById(ev.chordId, s.customChords);
    const share = measureBeats > 0 ? (segment.beats / measureBeats) * 100 : 100;
    const btn = el("button", {
      type: "button",
      class: "chip",
      "data-action": "preview-event",
      "data-index": String(segment.index),
      "data-seg-start": String(segment.eventOffset),
      "data-seg-beats": String(segment.beats),
    });
    btn.style.flex = "none";
    btn.style.width = share + "%";
    btn.append(el("span", { class: "fill", "aria-hidden": "true" }));
    if (ev.section) btn.append(el("span", { class: "chip-sec" }, ev.section));
    const label = el("span", { class: "label" });
    fillChord(label, chord);
    btn.append(label);
    return btn;
  }

  function measureButton(measure, s) {
    const wrap = el("div", {
      class: "measure" + (measure.segments.length > 1 ? " is-split" : ""),
    });
    const measureBeats = measure.filled || measure.segments.reduce((sum, segment) => sum + segment.beats, 0);
    measure.segments.forEach((segment) => wrap.append(chip(segment, s, measureBeats)));
    return wrap;
  }

  function renderDock() {
    const dock = document.getElementById("dock");
    const s = state();
    dock.replaceChildren();
    if (s.mode === "auto") {
      const prog = el("div", { class: "prog" });
      const beatsPerBar = (s.timeSignature && s.timeSignature[0]) || 4;
      groupProgressionMeasures(s.progression, beatsPerBar).forEach((measure) => {
        prog.append(measureButton(measure, s));
      });
      const beats = el("div", { class: "beats", id: "beats" });
      for (let i = 0; i < s.timeSignature[0]; i += 1) {
        beats.append(el("span", { class: i === 0 ? "dot is-accent" : "dot" }));
      }
      dock.className = "dock auto";
      dock.append(el("div", { class: "dock-auto" }, [
        el("div", { class: "transport" }, [
          el("button", { type: "button", class: "t-btn primary", "data-action": "play" }, "재생"),
          el("button", { type: "button", class: "t-btn", "data-action": "stop" }, "정지"),
          el("button", {
            type: "button",
            class: "t-btn" + (s.loop ? " on" : ""),
            "data-action": "toggle-loop",
            "aria-pressed": s.loop ? "true" : "false",
          }, "반복"),
          el("button", {
            type: "button",
            class: "t-btn" + (s.countIn ? " on" : ""),
            "data-action": "toggle-countin",
            "aria-pressed": s.countIn ? "true" : "false",
          }, "예비박"),
        ]),
        beats,
        prog,
      ]));
    } else {
      const row = el("div", { class: "dock-chords" });
      enabledChords(s).forEach((chord) => {
        row.append(chordButton(chord, s.currentChordId));
      });
      const align = s.dockAlign === "left" || s.dockAlign === "right" ? s.dockAlign : "center";
      dock.className = "dock manual align-" + align;
      dock.append(row);
    }
  }

  function segmentButtons(items, current, action, dataKey) {
    return el("div", { class: "segment" + (items.length > 2 ? " cols-" + items.length : "") }, items.map((item) => {
      const attrs = {
        type: "button",
        class: item.id === current ? "on" : "",
        "data-action": action,
        "aria-pressed": item.id === current ? "true" : "false",
      };
      attrs[dataKey] = item.id;
      return el("button", attrs, item.label);
    }));
  }

  function renderParts(s) {
    const parts = visibleParts(s);
    const order = el("div", { class: "order" });
    parts.forEach((id, index) => {
      const part = HF.theory.PART_BY_ID[id];
      const card = el("div", { class: "order-card" });
      card.style.background = part.color;
      card.style.color = part.ink;
      card.append(
        el("button", {
          type: "button",
          class: "nudge",
          "data-action": "move-part",
          "data-part": id,
          "data-dir": "-1",
          disabled: index === 0,
          "aria-label": "왼쪽으로",
        }, "←"),
        el("span", { class: "order-name" }, part.name),
        el("button", {
          type: "button",
          class: "nudge",
          "data-action": "move-part",
          "data-part": id,
          "data-dir": "1",
          disabled: index === parts.length - 1,
          "aria-label": "오른쪽으로",
        }, "→"),
      );
      order.append(card);
    });
    const duo = new Set(s.duoParts || []);
    const duoRow = el("div", { class: "choice" });
    ["p1", "p2", "p3"].forEach((id) => {
      const part = HF.theory.PART_BY_ID[id];
      const on = duo.has(id);
      const btn = el("button", {
        type: "button",
        class: "pick" + (on ? " on" : ""),
        "data-action": "toggle-duo",
        "data-part": id,
        "aria-pressed": on ? "true" : "false",
      }, part.name);
      if (on) {
        btn.style.background = part.color;
        btn.style.color = part.ink;
        btn.style.borderColor = "transparent";
      }
      duoRow.append(btn);
    });
    const count = s.partCount === 2 || s.partCount === 4 ? s.partCount : 3;
    return el("div", { class: "stack" }, [
      settingRow("성부", segmentButtons([
        { id: "2", label: "2성부" },
        { id: "3", label: "3성부" },
        { id: "4", label: "4성부" },
      ], String(count), "set-part-count", "data-count")),
      count === 2 ? el("p", { class: "group-label" }, "사용할 파트") : null,
      count === 2 ? duoRow : null,
      settingRow("화음 버튼", segmentButtons([
        { id: "left", label: "왼쪽" },
        { id: "center", label: "중앙" },
        { id: "right", label: "오른쪽" },
      ], s.dockAlign || "center", "set-dock", "data-align")),
      el("p", { class: "group-label" }, "화면 위치"),
      order,
    ]);
  }

  function renderChords(s) {
    const wrap = el("div");
    const enabled = new Set(s.enabledChordIds);
    HF.theory.CHORD_GROUPS.forEach((group) => {
      wrap.append(el("p", { class: "group-label" }, group.label));
      const grid = el("div", { class: "chord-grid" });
      group.ids.forEach((id) => {
        const chord = HF.theory.chordById(id, []);
        if (!chord) return;
        const on = enabled.has(id);
        const btn = el("button", {
          type: "button",
          class: "pick" + (on ? " on" : ""),
          "data-action": "toggle-chord",
          "data-id": id,
          "aria-pressed": on ? "true" : "false",
        });
        fillChord(btn, chord);
        grid.append(btn);
      });
      wrap.append(grid);
    });
    if (s.customChords.length) {
      wrap.append(el("p", { class: "group-label" }, "추가한 화음"));
      s.customChords.forEach((chord) => {
        const on = enabled.has(chord.id);
        const btn = el("button", {
          type: "button",
          class: "pick" + (on ? " on" : ""),
          "data-action": "toggle-chord",
          "data-id": chord.id,
          "aria-pressed": on ? "true" : "false",
        });
        fillChord(btn, chord);
        wrap.append(el("div", { class: "inline" }, [
          btn,
          el("button", {
            type: "button",
            class: "text-btn danger",
            "data-action": "delete-custom",
            "data-id": chord.id,
          }, "삭제"),
        ]));
      });
    }
    const degree = el("select", { id: "add-degree", "aria-label": "음도" });
    for (let n = 1; n <= 7; n += 1) degree.append(el("option", { value: String(n) }, String(n)));
    const quality = el("select", { id: "add-quality", "aria-label": "화음 종류" });
    HF.theory.ADDABLE_QUALITIES.forEach((id) => {
      quality.append(el("option", { value: id }, HF.theory.QUALITIES[id].name));
    });
    wrap.append(el("p", { class: "group-label" }, "화음 추가"));
    wrap.append(el("div", { class: "add-chord" }, [
      degree,
      quality,
      el("button", { type: "button", class: "text-btn", "data-action": "add-chord" }, "추가"),
    ]));
    return wrap;
  }

  function keyButtons(s) {
    const keys = el("div", { class: "key-grid" });
    HF.theory.KEYS.forEach((key) => {
      keys.append(el("button", {
        type: "button",
        class: "key-btn" + (s.key === key.id ? " on" : ""),
        "data-action": "set-key",
        "data-key": key.id,
      }, key.label));
    });
    return keys;
  }

  function renderVoicing(s) {
    const id = currentVoicingId(s);
    const chord = HF.theory.chordById(id, s.customChords);
    const voicing = (chord && s.voicings[chord.id]) || {};
    const select = el("select", { id: "voicing-chord", "data-field": "voicing-chord", "aria-label": "화음" });
    HF.theory.allChords(s.customChords).forEach((item) => {
      const opt = el("option", { value: item.id }, chordPlain(item));
      if (item.id === id) opt.selected = true;
      select.append(opt);
    });
    const wrap = el("div", null, [
      el("p", { class: "group-label" }, "조성"),
      keyButtons(s),
      select,
    ]);
    ["p1", "p2", "p3", "bass"].forEach((partId) => {
      const part = HF.theory.PART_BY_ID[partId];
      const name = el("div", { class: "voice-name" }, part.name);
      name.style.color = part.color;
      const grid = el("div", { class: "syl-grid" });
      HF.theory.SYLLABLES.forEach((syl) => {
        const on = voicing[partId] === syl.id;
        const btn = el("button", {
          type: "button",
          class: "syl" + (on ? " on" : ""),
          "data-action": "set-voicing",
          "data-part": partId,
          "data-syl": syl.id,
        }, syl.label);
        if (on) {
          btn.style.background = part.color;
          btn.style.color = part.ink;
          btn.style.borderColor = "transparent";
        }
        grid.append(btn);
      });
      wrap.append(el("div", { class: "voice-block" }, [name, grid]));
    });
    wrap.append(el("button", {
      type: "button",
      class: "text-btn",
      "data-action": "restore-voicing",
    }, "기본 보이싱"));
    return wrap;
  }

  function chordOptions(selected, index, chords) {
    const sel = el("select", {
      "data-field": "chordId",
      "data-index": String(index),
      "aria-label": "화음",
    });
    const blank = el("option", { value: "" }, "–");
    if (!selected) blank.selected = true;
    sel.append(blank);
    chords.forEach((chord) => {
      const opt = el("option", { value: chord.id }, chordPlain(chord));
      if (chord.id === selected) opt.selected = true;
      sel.append(opt);
    });
    return sel;
  }

  function renderProgression(s) {
    const wrap = el("div");
    const meters = el("div", { class: "meters" });
    HF.theory.METERS.forEach((meter) => {
      const on = s.timeSignature[0] === meter.beats && s.timeSignature[1] === meter.unit;
      meters.append(el("button", {
        type: "button",
        class: "meter" + (on ? " on" : ""),
        "data-action": "set-meter",
        "data-beats": String(meter.beats),
        "data-unit": String(meter.unit),
      }, meter.label));
    });
    const chords = HF.theory.allChords(s.customChords);
    const list = el("div");
    s.progression.forEach((ev, index) => {
      list.append(el("div", { class: "ev" }, [
        el("input", {
          type: "text",
          class: "ev-section",
          value: ev.section || "",
          maxlength: "8",
          autocomplete: "off",
          spellcheck: "false",
          "data-field": "section",
          "data-index": String(index),
          "aria-label": "구간",
        }),
        chordOptions(ev.chordId, index, chords),
        el("div", { class: "ev-nums" }, [
          el("label", { class: "ev-num" }, [
            "마디",
            el("input", {
              type: "number",
              min: "0",
              max: "64",
              value: String(ev.measures),
              "data-field": "measures",
              "data-index": String(index),
              "aria-label": "마디",
            }),
          ]),
          el("label", { class: "ev-num" }, [
            "박",
            el("input", {
              type: "number",
              min: "0",
              max: "32",
              step: "any",
              value: String(ev.beats || 0),
              "data-field": "beats",
              "data-index": String(index),
              "aria-label": "박",
            }),
          ]),
        ]),
        el("div", { class: "ev-move" }, [
          el("button", {
            type: "button",
            class: "mini",
            "data-action": "shift-event",
            "data-index": String(index),
            "data-dir": "-1",
            disabled: index === 0,
            "aria-label": "위로",
          }, "↑"),
          el("button", {
            type: "button",
            class: "mini",
            "data-action": "shift-event",
            "data-index": String(index),
            "data-dir": "1",
            disabled: index === s.progression.length - 1,
            "aria-label": "아래로",
          }, "↓"),
          el("button", {
            type: "button",
            class: "mini danger",
            "data-action": "delete-event",
            "data-index": String(index),
            "aria-label": "삭제",
          }, "✕"),
        ]),
      ]));
    });
    return el("div", null, [
      meters,
      settingRow("BPM", el("input", {
        type: "number",
        min: "40",
        max: "220",
        value: String(s.bpm),
        "data-field": "bpm",
        "aria-label": "BPM",
        style: "width:88px",
      })),
      settingRow("메트로놈", switchBtn(s.metronome, { "data-action": "toggle-metronome", "aria-label": "메트로놈" })),
      settingRow("예비박", el("div", { class: "meters" }, [1, 2].map((bars) => el("button", {
        type: "button",
        class: "meter" + (s.countInBars === bars ? " on" : ""),
        "data-action": "countin-bars",
        "data-bars": String(bars),
      }, bars + "마디")))),
      el("p", { class: "group-label" }, "화음 진행"),
      list,
      el("button", { type: "button", class: "text-btn", "data-action": "add-event" }, "마디 추가"),
    ]);
  }

  function renderPlayback(s) {
    const meters = el("div", { class: "meters" });
    HF.theory.METERS.forEach((meter) => {
      const on = s.timeSignature[0] === meter.beats && s.timeSignature[1] === meter.unit;
      meters.append(el("button", {
        type: "button",
        class: "meter" + (on ? " on" : ""),
        "data-action": "set-meter",
        "data-beats": String(meter.beats),
        "data-unit": String(meter.unit),
      }, meter.label));
    });
    const voices = el("div", { class: "stack" });
    ["p1", "p2", "p3", "bass"].forEach((id) => {
      voices.append(settingRow(HF.theory.PART_BY_ID[id].name, switchBtn(!!s.autoVoices[id], {
        "data-action": "toggle-auto-voice",
        "data-part": id,
        "aria-label": HF.theory.PART_BY_ID[id].name + " 자동 재생",
      })));
    });
    return el("div", null, [
      el("p", { class: "group-label" }, "재생 설정"),
      el("div", { class: "stack" }, [
        el("span", { class: "set-label" }, "박자"),
        meters,
      ]),
      settingRow("BPM", el("input", {
        type: "number",
        min: "40",
        max: "220",
        value: String(s.bpm),
        "data-field": "bpm",
        "aria-label": "BPM",
        style: "width:88px",
      })),
      settingRow("메트로놈", switchBtn(s.metronome, { "data-action": "toggle-metronome", "aria-label": "메트로놈" })),
      settingRow("예비박", el("div", { class: "meters" }, [1, 2].map((bars) => el("button", {
        type: "button",
        class: "meter" + (s.countInBars === bars ? " on" : ""),
        "data-action": "countin-bars",
        "data-bars": String(bars),
      }, bars + "마디")))),
      el("p", { class: "group-label" }, "소리 설정"),
      settingRow("음량", el("input", {
        type: "range",
        min: "0",
        max: "1",
        step: "0.01",
        value: String(s.volume),
        "data-field": "volume",
        "aria-label": "음량",
      })),
      settingRow("전환할 때 듣기", switchBtn(s.soundOnChange, {
        "data-action": "toggle-sound-on-change",
        "aria-label": "전환할 때 듣기",
      })),
      el("p", { class: "group-label" }, "성부별 자동 재생"),
      voices,
    ]);
  }

  function presetForm() {
    if (!HF.runtime.presetForm) HF.runtime.presetForm = blankPresetQuery();
    return HF.runtime.presetForm;
  }

  function presetQuery() {
    if (!HF.runtime.presetQuery) HF.runtime.presetQuery = blankPresetQuery();
    return HF.runtime.presetQuery;
  }

  function songPresets() {
    return HF.presets.builtin.filter((preset) => preset.kind === "song");
  }

  function cyclePresets() {
    return HF.presets.builtin.filter((preset) => preset.kind === "cycle" && preset.id !== "core");
  }

  function difficultyMark(id) {
    const item = (catalog().difficulties || []).find((row) => row.id === id);
    return item ? (item.mark || item.label) : "";
  }

  function keyLabel(id) {
    const key = HF.theory.KEYS.find((item) => item.id === id);
    return key ? key.label : (id || "");
  }

  function meterLabel(signature) {
    if (!signature || signature.length < 2) return "";
    return signature[0] + "/" + signature[1];
  }

  function publishers() {
    const names = [];
    songPresets().forEach((preset) => {
      if (preset.publisher && names.indexOf(preset.publisher) === -1) names.push(preset.publisher);
    });
    names.sort();
    return names;
  }

  function queryIsOpen(query) {
    return !query.difficulty && !query.grade && !query.publisher && !String(query.q || "").trim();
  }

  function matchingSongs(query) {
    const q = String(query.q || "").trim().toLowerCase();
    return songPresets().filter((preset) => {
      if (query.difficulty && preset.difficulty !== query.difficulty) return false;
      if (query.grade && preset.grade !== query.grade) return false;
      if (query.publisher && preset.publisher !== query.publisher) return false;
      if (q && preset.title.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function selectBox(field, value, options, label) {
    const sel = el("select", { "data-field": field, "aria-label": label });
    options.forEach((option) => {
      const node = el("option", { value: option.id }, option.label);
      if (option.id === value) node.selected = true;
      sel.append(node);
    });
    return sel;
  }

  function songButton(preset) {
    const meta = [keyLabel(preset.key), meterLabel(preset.timeSignature), difficultyMark(preset.difficulty)].filter(Boolean).join(" · ");
    const title = el("span", { class: "song-title" }, preset.title);
    if (preset.needsPlaybackReview) title.append(el("span", { class: "tag review" }, "검수"));
    const btn = el("button", {
      type: "button",
      class: "song-btn" + (preset.id === state().activePresetId ? " on" : ""),
      "data-action": "load-preset",
      "data-id": preset.id,
    }, [
      title,
      el("span", { class: "song-meta" }, meta),
    ]);
    return btn;
  }

  function renderPresetPopup() {
    const s = state();
    const form = presetForm();
    const query = presetQuery();
    const filters = document.getElementById("preset-filters");
    const body = document.getElementById("preset-pop-body");
    filters.replaceChildren(
      selectBox("preset-difficulty", form.difficulty, [{ id: "", label: "난이도 전체" }].concat(catalog().difficulties || []), "난이도"),
      selectBox("preset-grade", form.grade, [{ id: "", label: "학년군 전체" }].concat(catalog().grades || []), "학년군"),
      selectBox("preset-publisher", form.publisher, [{ id: "", label: "출판사 전체" }].concat(publishers().map((name) => ({ id: name, label: name }))), "출판사"),
      el("input", {
        type: "search",
        "data-field": "preset-q",
        value: form.q || "",
        placeholder: "곡명",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": "곡명 검색",
      }),
      el("button", { type: "button", class: "text-btn", "data-action": "preset-search" }, "찾기"),
      el("button", { type: "button", class: "text-btn", "data-action": "preset-clear" }, "조건 초기화"),
    );
    const songs = matchingSongs(query);
    const list = el("div", { class: "song-list" });
    if (!songs.length) list.append(el("p", { class: "group-label" }, "없음"));
    songs.forEach((preset) => list.append(songButton(preset)));
    const blocks = [list];
    if (queryIsOpen(query)) {
      const cycles = cyclePresets();
      if (cycles.length) {
        blocks.push(el("p", { class: "group-label" }, "순환"));
        cycles.forEach((preset) => blocks.push(songButton(preset)));
      }
    }
    blocks.push(el("p", { class: "group-label" }, "내 프리셋"));
    if (s.userPresets.length) {
      s.userPresets.forEach((preset) => {
        blocks.push(el("div", { class: "user-preset" }, [
          songButton(preset),
          el("button", {
            type: "button",
            class: "text-btn danger",
            "data-action": "delete-preset",
            "data-id": preset.id,
          }, "삭제"),
        ]));
      });
    }
    blocks.push(el("div", { class: "save-row" }, [
      el("input", {
        type: "text",
        id: "preset-name",
        "data-field": "preset-name",
        placeholder: "프리셋 이름",
        value: HF.runtime.presetDraft || "",
        maxlength: "40",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": "프리셋 이름",
      }),
      el("button", { type: "button", class: "text-btn", "data-action": "save-preset" }, "저장"),
    ]));
    blocks.push(el("button", {
      type: "button",
      class: "text-btn quiet",
      "data-action": HF.runtime.confirmReset ? "reset-all" : "reset-ask",
    }, HF.runtime.confirmReset ? "다시 누르면 처음 설정으로" : "처음 설정으로"));
    body.replaceChildren(el("div", { class: "stack" }, blocks));
  }

  function syncPresetPopup() {
    const pop = document.getElementById("preset-pop");
    if (!pop) return;
    const open = !!HF.runtime.presetOpen;
    pop.hidden = !open;
    pop.classList.toggle("open", open);
    if (open) pop.removeAttribute("inert");
    else pop.setAttribute("inert", "");
  }

  function renderDrawer() {
    const s = state();
    const body = document.getElementById("drawer-body");
    const scroll = body.scrollTop;
    const sameTab = HF.runtime.renderedTab === HF.runtime.drawerTab;
    document.getElementById("mode-switch").replaceChildren(el("div", { class: "segment" }, [
      el("button", {
        type: "button",
        class: s.mode === "manual" ? "on" : "",
        "data-action": "set-mode",
        "data-mode": "manual",
      }, "수동"),
      el("button", {
        type: "button",
        class: s.mode === "auto" ? "on" : "",
        "data-action": "set-mode",
        "data-mode": "auto",
      }, "자동"),
    ]));
    if (!TABS.some(([id]) => id === HF.runtime.drawerTab)) HF.runtime.drawerTab = "parts";
    const tabs = document.getElementById("tabs");
    tabs.replaceChildren();
    TABS.forEach(([id, label]) => {
      tabs.append(el("button", {
        type: "button",
        class: HF.runtime.drawerTab === id ? "on" : "",
        role: "tab",
        "data-action": "tab",
        "data-tab": id,
        "aria-selected": HF.runtime.drawerTab === id ? "true" : "false",
      }, label));
    });
    const view = {
      parts: renderParts,
      chords: renderChords,
      voicing: renderVoicing,
      playback: renderPlayback,
    }[HF.runtime.drawerTab] || renderParts;
    body.replaceChildren(view(s));
    HF.runtime.renderedTab = HF.runtime.drawerTab;
    body.scrollTop = sameTab ? scroll : 0;
  }

  function activePieceTitle(s) {
    return s.pieceTitle || "";
  }

  function paintReadout() {
    const s = state();
    const title = activePieceTitle(s);
    const titleEl = document.getElementById("piece-title");
    if (titleEl) {
      titleEl.textContent = title;
      titleEl.hidden = !title;
    }
    const key = HF.theory.keyById(s.key);
    const tonicText = (key.name || key.label) + " · 도=" + key.label;
    const tonicLabel = document.getElementById("tonic-label");
    const tonicBtn = document.getElementById("tonic");
    if (tonicLabel && tonicLabel.textContent !== tonicText) tonicLabel.textContent = tonicText;
    if (tonicBtn) tonicBtn.setAttribute("aria-label", tonicText + " 듣기");
    const section = sectionName();
    const sec = document.getElementById("section-label");
    sec.textContent = section;
    sec.hidden = !section;
    const nameEl = document.getElementById("chord-name");
    const chord = HF.theory.chordById(s.currentChordId, s.customChords);
    const id = chord ? chord.id : "";
    if (nameEl.dataset.chord !== id) {
      nameEl.dataset.chord = id;
      fillChord(nameEl, chord);
    }
  }

  function paintStage() {
    const s = state();
    const parts = visibleParts(s);
    const buttons = Array.from(document.querySelectorAll("#stage .part"));
    const same = buttons.length === parts.length && parts.every((id, i) => buttons[i].dataset.part === id);
    if (!same) {
      renderStage();
      return;
    }
    const bounds = pitchBounds(s);
    parts.forEach((id, index) => {
      const label = stageSyllable(s, id);
      const syl = buttons[index].querySelector(".syllable");
      const name = syl.querySelector(".syllable-name") || syl;
      if (name.textContent !== label) {
        name.textContent = label;
        syl.classList.toggle("long", label.length > 1);
      }
      applySyllablePitch(syl, s, id, bounds);
      let next = syl.querySelector(".syllable-next");
      if (!next) {
        next = el("span", { class: "syllable-next", "aria-hidden": "true" });
        syl.append(next);
      }
      const nextLabel = nextSyllableLabel(s, id);
      if (next.textContent !== nextLabel) next.textContent = nextLabel;
      next.classList.toggle("is-empty", !nextLabel);
      applyNextPitch(next, s, id, bounds);
    });
  }

  function paintDots() {
    const rt = HF.runtime;
    document.querySelectorAll("#beats .dot").forEach((dot, index) => {
      dot.classList.toggle("is-on", !!(rt.playing && rt.beatInBar === index));
    });
  }

  function scrollChildX(container, child, align) {
    if (!container || !child) return;
    const cRect = container.getBoundingClientRect();
    const eRect = child.getBoundingClientRect();
    let next = container.scrollLeft;
    if (align === "start") next += eRect.left - cRect.left;
    else if (align === "end") next += eRect.right - cRect.right;
    else next += (eRect.left - cRect.left) - (cRect.width - eRect.width) / 2;
    const max = Math.max(0, container.scrollWidth - container.clientWidth);
    container.scrollLeft = Math.max(0, Math.min(max, next));
  }

  function lockPageScroll() {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    if (document.documentElement.scrollLeft || document.documentElement.scrollTop) {
      document.documentElement.scrollLeft = 0;
      document.documentElement.scrollTop = 0;
    }
    if (document.body.scrollLeft || document.body.scrollTop) {
      document.body.scrollLeft = 0;
      document.body.scrollTop = 0;
    }
  }

  function chipIsCurrent(chipEl, rt) {
    if (!(rt.playing && !rt.countingIn)) return false;
    if (Number(chipEl.dataset.index) !== rt.progIndex) return false;
    const start = Number(chipEl.dataset.segStart) || 0;
    const len = Number(chipEl.dataset.segBeats) || rt.eventBeats || 1;
    const beat = Number(rt.eventBeat) || 0;
    return beat + 1e-6 >= start && beat < start + len - 1e-9;
  }

  function paintChips() {
    const rt = HF.runtime;
    document.querySelectorAll(".chip").forEach((chipEl) => {
      const index = Number(chipEl.dataset.index);
      const current = chipIsCurrent(chipEl, rt);
      chipEl.classList.toggle("is-current", current);
      chipEl.classList.toggle("is-armed", !!(rt.playing && rt.countingIn && index === rt.progIndex));
      const fill = chipEl.querySelector(".fill");
      if (fill) {
        const start = Number(chipEl.dataset.segStart) || 0;
        const len = Number(chipEl.dataset.segBeats) || rt.eventBeats || 1;
        const local = (Number(rt.eventBeat) || 0) - start;
        const pct = current ? Math.min(100, Math.max(0, ((local + 1) / len) * 100)) : 0;
        fill.style.width = pct + "%";
      }
    });
    const scrollKey = rt.playing && !rt.countingIn
      ? String(rt.progIndex) + ":" + String(rt.eventBeat || 0)
      : "";
    if (scrollKey && rt.scrolledIndex !== scrollKey) {
      rt.scrolledIndex = scrollKey;
      const current = document.querySelector(".chip.is-current");
      scrollChildX(document.querySelector(".prog"), current, "center");
    }
  }

  function paintChordButtons() {
    const id = state().currentChordId;
    document.querySelectorAll(".chord-btn").forEach((btn) => {
      btn.classList.toggle("is-on", btn.dataset.id === id);
    });
  }

  function speak() {
    const s = state();
    const rt = HF.runtime;
    if (rt.spokenId === s.currentChordId && rt.spokenTick === rt.progIndex) return;
    rt.spokenId = s.currentChordId;
    rt.spokenTick = rt.progIndex;
    const chord = HF.theory.chordById(s.currentChordId, s.customChords);
    const voicing = s.voicings[s.currentChordId] || {};
    const parts = visibleParts(s).map((id) => {
      return HF.theory.PART_BY_ID[id].name + " " + HF.theory.syllableLabel(voicing[id]);
    }).join(", ");
    const prefix = chord ? chordPlain(chord) : "";
    const mark = s.mode === "auto" ? (rt.progIndex + 1) + " " : "";
    document.getElementById("live").textContent = mark + (prefix ? prefix + ". " : "") + parts;
  }

  function paintLive() {
    paintReadout();
    paintStage();
    paintDots();
    paintChips();
    paintChordButtons();
    speak();
  }

  function toggleFullscreen() {
    const pending = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    if (pending && pending.catch) pending.catch(() => {});
  }

  function syncFullscreen() {
    const btn = document.querySelector('[data-action="fullscreen"]');
    if (!btn) return;
    const on = !!document.fullscreenElement;
    btn.replaceChildren(icon(on ? "exitfull" : "full"));
    btn.setAttribute("aria-label", on ? "전체 화면 끄기" : "전체 화면");
    lockPageScroll();
  }

  function preventZoomGesture(event) {
    if (event.cancelable) event.preventDefault();
  }

  function onTouchMove(event) {
    if (event.touches && event.touches.length > 1 && event.cancelable) event.preventDefault();
  }

  function bindViewportLock() {
    document.addEventListener("gesturestart", preventZoomGesture, { passive: false });
    document.addEventListener("gesturechange", preventZoomGesture, { passive: false });
    document.addEventListener("gestureend", preventZoomGesture, { passive: false });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("scroll", lockPageScroll, { passive: true });
    window.addEventListener("resize", lockPageScroll);
    window.addEventListener("orientationchange", lockPageScroll);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", lockPageScroll);
      window.visualViewport.addEventListener("scroll", lockPageScroll);
    }
  }

  function renderAll() {
    const s = state();
    const drawer = document.getElementById("drawer");
    document.body.classList.toggle("drawer-open", HF.runtime.drawer);
    drawer.classList.toggle("open", HF.runtime.drawer);
    drawer.setAttribute("aria-hidden", HF.runtime.drawer ? "false" : "true");
    if (HF.runtime.drawer) drawer.removeAttribute("inert");
    else drawer.setAttribute("inert", "");
    renderStage();
    renderDock();
    renderDrawer();
    syncPresetPopup();
    paintLive();
    syncFullscreen();
  }

  function flashPart(id) {
    const node = document.querySelector('#stage .part[data-part="' + id + '"]');
    if (!node) return;
    node.classList.remove("is-sounding");
    void node.offsetWidth;
    node.classList.add("is-sounding");
    root.setTimeout(() => node.classList.remove("is-sounding"), 320);
  }

  function hear(partIds) {
    const s = state();
    if (!s.currentChordId) return;
    const notes = HF.transport.notesFor(s.currentChordId, partIds, s);
    if (!notes.length) return;
    HF.audio.playParts(notes, { pronunciation: s.pronunciation, duration: 1.35 });
    partIds.forEach(flashPart);
  }

  function hearTonic() {
    const s = state();
    const midi = HF.theory.midiFor("do", s.key, s.octave);
    if (midi == null) return;
    HF.audio.playParts([{ partId: "tonic", syllableId: "do", midi }], {
      pronunciation: s.pronunciation,
      duration: 1.35,
    });
  }

  function selectChord(id) {
    if (HF.transport.isPlaying()) return;
    if (!id) return;
    HF.runtime.voicingChordId = null;
    HF.state.update((s) => { s.currentChordId = id; });
    paintLive();
    if (state().soundOnChange) hear(visibleParts(state()));
    const btn = document.querySelector('.chord-btn[data-id="' + id + '"]');
    if (btn) {
      const align = state().dockAlign;
      const inline = align === "left" ? "start" : (align === "right" ? "end" : "center");
      scrollChildX(btn.parentElement, btn, inline);
    }
    lockPageScroll();
  }

  function stepChord(dir) {
    const chords = enabledChords(state());
    if (!chords.length) return;
    let index = chords.findIndex((chord) => chord.id === state().currentChordId);
    if (index < 0) index = dir > 0 ? -1 : 0;
    const next = chords[(index + dir + chords.length) % chords.length];
    selectChord(next.id);
  }

  function findPreset(id) {
    return HF.presets.byId(id) || state().userPresets.find((preset) => preset.id === id) || null;
  }

  function applyPreset(preset) {
    if (!preset) return;
    if (HF.transport.isPlaying()) HF.transport.stop();
    HF.state.update((s) => {
      if (preset.kind === "user" && preset.customChords) {
        s.customChords = structuredClone(preset.customChords);
      }
      if (preset.key) s.key = preset.key;
      if (preset.kind === "user") {
        if (preset.voicings) s.voicings = structuredClone(preset.voicings);
      } else {
        s.voicings = HF.voicings.forKey(s.key, s.customChords);
      }
      if (preset.timeSignature) s.timeSignature = preset.timeSignature.slice();
      if (preset.bpm != null && preset.bpm !== "") s.bpm = Number(preset.bpm);
      if (preset.enabledChordIds) s.enabledChordIds = preset.enabledChordIds.slice();
      if (preset.progression) s.progression = structuredClone(preset.progression);
      const first = s.progression[0];
      s.currentChordId = first && first.chordId ? first.chordId : (first ? "" : s.currentChordId);
      s.activePresetId = preset.id;
      s.pieceTitle = (preset.kind === "song" || preset.kind === "user") ? (preset.title || "") : "";
      HF.theory.allChords(s.customChords).forEach((chord) => {
        s.voicings[chord.id] = HF.voicings.ensureVoicing(s.voicings[chord.id], chord, s.key);
      });
    });
    HF.runtime.presetOpen = false;
    HF.runtime.progIndex = 0;
    HF.runtime.countingIn = false;
    HF.runtime.playing = false;
    HF.runtime.voicingChordId = state().currentChordId;
    HF.runtime.spokenId = null;
    renderAll();
  }

  function swapParts(partId, otherId) {
    HF.state.update((s) => {
      const a = s.layout.indexOf(partId);
      const b = s.layout.indexOf(otherId);
      if (a < 0 || b < 0 || a === b) return;
      const tmp = s.layout[a];
      s.layout[a] = s.layout[b];
      s.layout[b] = tmp;
    });
    renderAll();
  }

  function capture(title) {
    const s = state();
    return {
      kind: "user",
      title,
      openIn: s.mode,
      key: s.key,
      octave: s.octave,
      timeSignature: s.timeSignature.slice(),
      bpm: s.bpm,
      countIn: s.countIn,
      countInBars: s.countInBars,
      loop: s.loop,
      metronome: s.metronome,
      showBass: s.partCount === 4,
      partCount: s.partCount,
      duoParts: s.duoParts.slice(),
      dockAlign: s.dockAlign,
      customChords: structuredClone(s.customChords),
      voicings: structuredClone(s.voicings),
      enabledChordIds: s.enabledChordIds.slice(),
      progression: structuredClone(s.progression),
      partOctaves: structuredClone(s.partOctaves),
      pronunciation: s.pronunciation,
      autoVoices: structuredClone(s.autoVoices),
      layout: s.layout.slice(),
    };
  }

  function movePart(partId, dir) {
    HF.state.update((s) => {
      const visible = visibleParts(s);
      const index = visible.indexOf(partId);
      const next = index + dir;
      if (index < 0 || next < 0 || next >= visible.length) return;
      const a = s.layout.indexOf(visible[index]);
      const b = s.layout.indexOf(visible[next]);
      const tmp = s.layout[a];
      s.layout[a] = s.layout[b];
      s.layout[b] = tmp;
    });
    renderAll();
  }

  function changeTiming(fn) {
    edit(fn);
    if (HF.transport.isPlaying()) HF.transport.stop();
    else renderAll();
  }

  function changeProgression(fn) {
    edit(fn);
    if (HF.transport.isPlaying()) HF.transport.stop();
    else renderAll();
  }

  function handle(node) {
    const action = node.dataset.action;
    const s = state();
    if (action === "drawer") {
      HF.runtime.drawer = !HF.runtime.drawer;
      HF.runtime.presetOpen = false;
      HF.runtime.confirmReset = false;
      renderAll();
      return;
    }
    if (action === "open-presets") {
      HF.runtime.drawer = false;
      HF.runtime.presetOpen = !HF.runtime.presetOpen;
      if (HF.runtime.presetOpen) renderPresetPopup();
      renderAll();
      return;
    }
    if (action === "close-presets") {
      HF.runtime.presetOpen = false;
      HF.runtime.confirmReset = false;
      renderAll();
      return;
    }
    if (action === "preset-search") {
      const form = presetForm();
      HF.runtime.presetQuery = {
        difficulty: form.difficulty || "",
        grade: form.grade || "",
        publisher: form.publisher || "",
        q: form.q || "",
      };
      renderPresetPopup();
      return;
    }
    if (action === "preset-clear") {
      HF.runtime.presetForm = blankPresetQuery();
      HF.runtime.presetQuery = blankPresetQuery();
      renderPresetPopup();
      return;
    }
    if (action === "close-drawer") {
      HF.runtime.drawer = false;
      HF.runtime.confirmReset = false;
      renderAll();
      return;
    }
    if (action === "fullscreen") {
      toggleFullscreen();
      return;
    }
    if (action === "listen-all") {
      hear(visibleParts(s));
      return;
    }
    if (action === "hear-part") {
      hear([node.dataset.part]);
      return;
    }
    if (action === "hear-tonic") {
      hearTonic();
      return;
    }
    if (action === "select-chord") {
      selectChord(node.dataset.id);
      return;
    }
    if (action === "preview-event") {
      if (HF.transport.isPlaying()) return;
      const index = Number(node.dataset.index);
      const ev = s.progression[index];
      if (!ev) return;
      HF.runtime.progIndex = index;
      HF.runtime.voicingChordId = null;
      HF.state.update((st) => { st.currentChordId = ev.chordId; });
      paintLive();
      return;
    }
    if (action === "play") {
      HF.transport.play();
      return;
    }
    if (action === "stop") {
      HF.transport.stop();
      return;
    }
    if (action === "toggle-loop") {
      edit((st) => { st.loop = !st.loop; });
      renderAll();
      return;
    }
    if (action === "toggle-countin") {
      edit((st) => { st.countIn = !st.countIn; });
      renderAll();
      return;
    }
    if (action === "set-mode") {
      if (HF.transport.isPlaying()) HF.transport.stop();
      HF.state.update((st) => { st.mode = node.dataset.mode; });
      HF.runtime.beatInBar = -1;
      HF.runtime.spokenId = null;
      renderAll();
      return;
    }
    if (action === "tab") {
      HF.runtime.drawerTab = node.dataset.tab;
      HF.runtime.confirmReset = false;
      renderAll();
      return;
    }
    if (action === "set-part-count") {
      const count = Number(node.dataset.count);
      if (count !== 2 && count !== 3 && count !== 4) return;
      HF.state.update((st) => {
        st.partCount = count;
        st.showBass = count === 4;
      });
      renderAll();
      return;
    }
    if (action === "toggle-duo") {
      const id = node.dataset.part;
      HF.state.update((st) => {
        const melody = ["p1", "p2", "p3"];
        if (melody.indexOf(id) === -1) return;
        const duo = new Set((st.duoParts || ["p1", "p2"]).filter((partId) => melody.indexOf(partId) !== -1));
        if (duo.has(id)) return;
        const ordered = st.layout.filter((partId) => duo.has(partId));
        if (ordered.length) duo.delete(ordered[0]);
        duo.add(id);
        st.duoParts = melody.filter((partId) => duo.has(partId));
        if (st.duoParts.length !== 2) st.duoParts = ["p1", "p2"];
      });
      renderAll();
      return;
    }
    if (action === "set-dock") {
      const align = node.dataset.align;
      if (align !== "left" && align !== "center" && align !== "right") return;
      HF.state.update((st) => { st.dockAlign = align; });
      renderAll();
      return;
    }
    if (action === "move-part") {
      movePart(node.dataset.part, Number(node.dataset.dir));
      return;
    }
    if (action === "toggle-chord") {
      const id = node.dataset.id;
      edit((st) => {
        if (st.enabledChordIds.includes(id)) {
          st.enabledChordIds = st.enabledChordIds.filter((item) => item !== id);
          if (st.currentChordId === id) {
            const left = enabledChords(st);
            st.currentChordId = (left[0] && left[0].id) || st.currentChordId;
          }
        } else {
          st.enabledChordIds.push(id);
        }
      });
      renderAll();
      return;
    }
    if (action === "add-chord") {
      const degree = Number(document.getElementById("add-degree").value);
      const quality = document.getElementById("add-quality").value;
      const chord = HF.theory.chordIdentity(degree, quality);
      edit((st) => {
        const known = HF.theory.chordById(chord.id, st.customChords);
        if (!known) st.customChords.push(chord);
        if (!st.voicings[chord.id]) {
          st.voicings[chord.id] = HF.voicings.forChord(HF.theory.chordById(chord.id, st.customChords) || chord, st.key);
        }
        if (!st.enabledChordIds.includes(chord.id)) st.enabledChordIds.push(chord.id);
        st.currentChordId = chord.id;
      });
      renderAll();
      return;
    }
    if (action === "delete-custom") {
      const id = node.dataset.id;
      edit((st) => {
        st.customChords = st.customChords.filter((chord) => chord.id !== id);
        st.enabledChordIds = st.enabledChordIds.filter((item) => item !== id);
        st.progression = st.progression.filter((ev) => ev.chordId !== id);
        if (st.currentChordId === id) st.currentChordId = st.enabledChordIds[0] || "1";
      });
      if (HF.transport.isPlaying()) HF.transport.stop();
      else renderAll();
      return;
    }
    if (action === "set-voicing") {
      const id = currentVoicingId(s);
      edit((st) => {
        if (!st.voicings[id]) st.voicings[id] = { p1: "do", p2: "do", p3: "do", bass: "do" };
        const partId = node.dataset.part;
        const previous = st.voicings[id].midi && st.voicings[id].midi[partId];
        st.voicings[id][partId] = node.dataset.syl;
        st.voicings[id].midi = st.voicings[id].midi || {};
        if (partId === "p1" || partId === "p2" || partId === "p3") {
          st.voicings[id].midi[partId] = HF.voicings.midiFromSyllable(node.dataset.syl, st.key, previous);
        }
        if (!HF.transport.isPlaying()) st.currentChordId = id;
      });
      renderAll();
      return;
    }
    if (action === "restore-voicing") {
      const id = currentVoicingId(s);
      edit((st) => {
        const chord = HF.theory.chordById(id, st.customChords);
        if (chord) st.voicings[id] = HF.voicings.forChord(chord, st.key);
      });
      renderAll();
      return;
    }
    if (action === "set-meter") {
      changeTiming((st) => {
        st.timeSignature = [Number(node.dataset.beats), Number(node.dataset.unit)];
      });
      return;
    }
    if (action === "toggle-metronome") {
      edit((st) => { st.metronome = !st.metronome; });
      renderAll();
      return;
    }
    if (action === "countin-bars") {
      edit((st) => {
        st.countInBars = Number(node.dataset.bars);
        st.countIn = true;
      });
      renderAll();
      return;
    }
    if (action === "add-event") {
      changeProgression((st) => {
        st.progression.push({
          id: "u" + Date.now().toString(36),
          chordId: st.currentChordId || st.enabledChordIds[0] || "1",
          measures: 1,
          beats: 0,
          section: "",
        });
      });
      return;
    }
    if (action === "delete-event") {
      const index = Number(node.dataset.index);
      changeProgression((st) => { st.progression.splice(index, 1); });
      return;
    }
    if (action === "shift-event") {
      const index = Number(node.dataset.index);
      const dir = Number(node.dataset.dir);
      const next = index + dir;
      if (next < 0 || next >= s.progression.length) return;
      changeProgression((st) => {
        const tmp = st.progression[index];
        st.progression[index] = st.progression[next];
        st.progression[next] = tmp;
      });
      return;
    }
    if (action === "set-key") {
      changeTiming((st) => {
        st.key = node.dataset.key;
        HF.theory.allChords(st.customChords).forEach((chord) => {
          st.voicings[chord.id] = HF.voicings.retuneVoicing(st.voicings[chord.id], chord, st.key);
        });
      });
      return;
    }
    if (action === "set-pron") {
      HF.state.update((st) => { st.pronunciation = node.dataset.pron; });
      renderAll();
      return;
    }
    if (action === "octave") {
      HF.state.update((st) => { st.octave = clamp(st.octave + Number(node.dataset.delta), 2, 6); });
      renderAll();
      return;
    }
    if (action === "part-octave") {
      const id = node.dataset.part;
      HF.state.update((st) => {
        st.partOctaves[id] = clamp((st.partOctaves[id] || 0) + Number(node.dataset.delta), -2, 2);
      });
      renderAll();
      return;
    }
    if (action === "toggle-sound-on-change") {
      HF.state.update((st) => { st.soundOnChange = !st.soundOnChange; });
      renderAll();
      return;
    }
    if (action === "toggle-auto-voice") {
      const id = node.dataset.part;
      HF.state.update((st) => { st.autoVoices[id] = !st.autoVoices[id]; });
      renderAll();
      return;
    }
    if (action === "load-preset") {
      applyPreset(findPreset(node.dataset.id));
      return;
    }
    if (action === "save-preset") {
      const title = (HF.runtime.presetDraft || "").trim();
      if (!title) {
        const input = document.getElementById("preset-name");
        if (input) input.focus();
        return;
      }
      const preset = capture(title);
      preset.id = "user-" + Date.now().toString(36);
      HF.state.update((st) => {
        st.userPresets.push(preset);
        st.activePresetId = preset.id;
      });
      HF.runtime.presetDraft = "";
      renderAll();
      if (HF.runtime.presetOpen) renderPresetPopup();
      return;
    }
    if (action === "delete-preset") {
      const id = node.dataset.id;
      HF.state.update((st) => {
        st.userPresets = st.userPresets.filter((preset) => preset.id !== id);
        if (st.activePresetId === id) st.activePresetId = null;
      });
      renderAll();
      if (HF.runtime.presetOpen) renderPresetPopup();
      return;
    }
    if (action === "reset-ask") {
      HF.runtime.confirmReset = true;
      if (HF.runtime.presetOpen) renderPresetPopup();
      else renderAll();
      return;
    }
    if (action === "reset-all") {
      if (HF.transport.isPlaying()) HF.transport.stop();
      HF.state.reset();
      HF.runtime.confirmReset = false;
      HF.runtime.progIndex = 0;
      HF.runtime.presetDraft = "";
      HF.runtime.presetOpen = false;
      HF.runtime.voicingChordId = state().currentChordId;
      HF.runtime.spokenId = null;
      renderAll();
    }
  }

  function onClick(event) {
    const actionEl = event.target.closest("[data-action]");
    const inDrawer = !!event.target.closest("#drawer");
    const inPreset = !!event.target.closest("#preset-pop");
    if (eatPartClick && actionEl && actionEl.dataset.action === "hear-part") {
      eatPartClick = false;
      event.preventDefault();
      return;
    }
    eatPartClick = false;
    if (actionEl) handle(actionEl);
    const toggler = actionEl && actionEl.dataset.action === "drawer";
    const presetToggle = actionEl && (actionEl.dataset.action === "open-presets" || actionEl.dataset.action === "close-presets");
    const presetBackdrop = event.target.id === "preset-pop";
    if (HF.runtime.presetOpen && (presetBackdrop || (!inPreset && !presetToggle))) {
      HF.runtime.presetOpen = false;
      renderAll();
    }
    if (HF.runtime.drawer && !inDrawer && !toggler) {
      HF.runtime.drawer = false;
      HF.runtime.confirmReset = false;
      renderAll();
    }
  }

  function onField(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target.tagName === "SELECT" && event.type !== "change") return;
    if (target.tagName !== "SELECT" && event.type !== "input") return;
    const field = target.dataset.field;
    if (!field) return;
    if (field === "preset-name") {
      HF.runtime.presetDraft = target.value;
      return;
    }
    if (field === "preset-q" || field === "preset-difficulty" || field === "preset-grade" || field === "preset-publisher") {
      const form = presetForm();
      if (field === "preset-q") form.q = target.value;
      if (field === "preset-difficulty") form.difficulty = target.value;
      if (field === "preset-grade") form.grade = target.value;
      if (field === "preset-publisher") form.publisher = target.value;
      return;
    }
    if (field === "volume") {
      const value = Number(target.value);
      HF.state.update((s) => { s.volume = value; });
      HF.audio.setVolume(value);
      return;
    }
    if (field === "bpm") {
      if (target.value === "") return;
      const value = Number(target.value);
      if (!Number.isFinite(value)) return;
      edit((s) => { s.bpm = value; });
      if (HF.transport.isPlaying()) HF.transport.stop();
      return;
    }
    if (field === "voicing-chord") {
      HF.runtime.voicingChordId = target.value;
      if (!HF.transport.isPlaying()) {
        HF.state.update((s) => { s.currentChordId = target.value; });
      }
      renderAll();
      return;
    }
    if (field === "section" || field === "measures" || field === "beats" || field === "chordId") {
      const index = Number(target.dataset.index);
      let value = target.value;
      if (field === "measures" || field === "beats") {
        if (target.value === "") return;
        value = Number(target.value);
        if (!Number.isFinite(value)) return;
      }
      edit((s) => {
        const ev = s.progression[index];
        if (!ev) return;
        ev[field] = value;
        if (field === "chordId") ev.empty = !value;
        if (field === "chordId" && index === HF.runtime.progIndex && !HF.transport.isPlaying()) {
          s.currentChordId = value;
        }
      });
      if (field !== "section" && HF.transport.isPlaying()) HF.transport.stop();
      else if (field === "chordId") renderAll();
      else paintLive();
    }
  }

  function onBlur(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const field = target.dataset.field;
    if (field === "bpm") {
      const value = clamp(parseInt(target.value, 10) || 80, 40, 220);
      target.value = String(value);
      if (state().bpm !== value) edit((s) => { s.bpm = value; });
    }
    if (field === "measures" || field === "beats") {
      const max = field === "measures" ? 64 : 32;
      const raw = field === "beats" ? parseFloat(target.value) : parseInt(target.value, 10);
      const value = clamp(Math.round((raw || 0) * 1000) / 1000, 0, max);
      target.value = String(value);
      const index = Number(target.dataset.index);
      const ev = state().progression[index];
      if (ev && ev[field] !== value) {
        edit((s) => {
          if (s.progression[index]) s.progression[index][field] = value;
        });
      }
    }
  }

  function isTyping(event) {
    const target = event.target;
    if (!target || !target.tagName) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
  }

  function degreeFromCode(code) {
    if (!code) return 0;
    let named = "";
    if (code.indexOf("Numpad") === 0) named = code.slice(6);
    else if (code.indexOf("Digit") === 0) named = code.slice(5);
    else return 0;
    const n = Number(named);
    if (!Number.isInteger(n) || n < 1 || n > 7) return 0;
    return n;
  }

  function onKey(event) {
    if (event.repeat || isTyping(event)) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (state().mode === "auto") {
        if (HF.transport.isPlaying()) HF.transport.stop();
        else HF.transport.play();
      }
      return;
    }
    if (event.code === "Escape") {
      if (HF.runtime.presetOpen) {
        HF.runtime.presetOpen = false;
        HF.runtime.confirmReset = false;
        renderAll();
        return;
      }
      if (HF.runtime.drawer) {
        HF.runtime.drawer = false;
        renderAll();
        return;
      }
      if (document.fullscreenElement) return;
      if (HF.transport.isPlaying()) HF.transport.stop();
      return;
    }
    if (event.code === "KeyF") {
      event.preventDefault();
      toggleFullscreen();
      return;
    }
    if (!HF.transport.isPlaying() && (event.code === "ArrowRight" || event.code === "ArrowLeft")) {
      if (state().mode !== "manual") return;
      event.preventDefault();
      stepChord(event.code === "ArrowRight" ? 1 : -1);
      return;
    }
    const degree = degreeFromCode(event.code);
    if (degree && !HF.transport.isPlaying()) {
      const id = String(degree);
      const enabled = state().enabledChordIds || [];
      if (enabled.indexOf(id) !== -1 && HF.theory.chordById(id, state().customChords)) {
        event.preventDefault();
        selectChord(id);
      }
    }
  }

  let eatPartClick = false;
  let partDrag = null;

  function clearDragMarks() {
    document.querySelectorAll("#stage .part").forEach((node) => {
      node.classList.remove("is-drag", "is-drop");
    });
  }

  function onPartPointerDown(event) {
    const stage = document.getElementById("stage");
    const part = event.target.closest(".part");
    if (!part || !stage.contains(part)) return;
    if (event.button != null && event.button !== 0) return;
    partDrag = {
      id: part.dataset.part,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      pointerId: event.pointerId,
    };
    try { if (part.setPointerCapture) part.setPointerCapture(event.pointerId); } catch (e) { /* synthetic or unsupported */ }
  }

  function partAtPoint(x, y) {
    const stack = document.elementsFromPoint(x, y);
    for (let i = 0; i < stack.length; i += 1) {
      const part = stack[i].closest && stack[i].closest("#stage .part");
      if (part) return part;
    }
    return null;
  }

  function onPartPointerMove(event) {
    if (!partDrag || event.pointerId !== partDrag.pointerId) return;
    const dx = event.clientX - partDrag.x;
    const dy = event.clientY - partDrag.y;
    if (!partDrag.moved && dx * dx + dy * dy < 100) return;
    partDrag.moved = true;
    const over = partAtPoint(event.clientX, event.clientY);
    document.querySelectorAll("#stage .part").forEach((node) => {
      node.classList.toggle("is-drag", node.dataset.part === partDrag.id);
      node.classList.toggle("is-drop", !!(over && node === over && node.dataset.part !== partDrag.id));
    });
  }

  function onPartPointerUp(event) {
    if (!partDrag || event.pointerId !== partDrag.pointerId) return;
    const drag = partDrag;
    partDrag = null;
    const over = partAtPoint(event.clientX, event.clientY);
    clearDragMarks();
    if (!drag.moved) return;
    eatPartClick = true;
    root.setTimeout(() => { eatPartClick = false; }, 400);
    if (over && over.dataset.part !== drag.id) swapParts(drag.id, over.dataset.part);
  }

  function init() {
    const menu = document.querySelector('[data-action="drawer"]');
    const listen = document.querySelector('[data-action="listen-all"]');
    const close = document.querySelector('[data-action="close-drawer"]');
    const presetClose = document.querySelector('[data-action="close-presets"]');
    if (menu) menu.replaceChildren(icon("menu"));
    if (listen) listen.replaceChildren(icon("listen"));
    if (close) close.replaceChildren(icon("close"));
    if (presetClose) presetClose.replaceChildren(icon("close"));
    const tonic = document.getElementById("tonic");
    if (tonic && !tonic.querySelector(".ico")) tonic.append(icon("listen"));
    document.addEventListener("click", onClick);
    const drawer = document.getElementById("drawer");
    drawer.addEventListener("input", onField);
    drawer.addEventListener("change", onField);
    drawer.addEventListener("focusout", onBlur);
    const pop = document.getElementById("preset-pop");
    pop.addEventListener("input", onField);
    pop.addEventListener("change", onField);
    pop.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !event.target || !event.target.dataset) return;
      if (event.target.dataset.field !== "preset-q") return;
      event.preventDefault();
      const form = presetForm();
      form.q = event.target.value;
      HF.runtime.presetQuery = {
        difficulty: form.difficulty || "",
        grade: form.grade || "",
        publisher: form.publisher || "",
        q: form.q || "",
      };
      renderPresetPopup();
    });
    const stage = document.getElementById("stage");
    stage.addEventListener("pointerdown", onPartPointerDown);
    stage.addEventListener("pointermove", onPartPointerMove);
    stage.addEventListener("pointerup", onPartPointerUp);
    stage.addEventListener("pointercancel", (event) => {
      if (!partDrag || event.pointerId !== partDrag.pointerId) return;
      partDrag = null;
      clearDragMarks();
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", syncFullscreen);
    bindViewportLock();
    renderAll();
    lockPageScroll();
  }

  HF.ui = { init, renderAll, paintLive };
})(typeof window !== "undefined" ? window : globalThis);
