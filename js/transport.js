(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  const transport = {
    running: false,
    timer: 0,
    raf: 0,
    cues: [],
    cueIndex: 0,
    builtUntil: 0,
    evIndex: 0,
    events: [],
    beatDur: 0.5,
    beatsPerBar: 4,
    beatCursor: 0,
    loop: true,
    metronome: true,
    playToken: 0,
  };

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function eventBeats(ev, beatsPerBar) {
    const measures = Math.max(0, Number(ev.measures) || 0);
    const beats = Math.max(0, Number(ev.beats) || 0);
    return measures * beatsPerBar + beats;
  }

  function isPlaying() {
    return transport.running;
  }

  function halt() {
    transport.playToken += 1;
    transport.running = false;
    if (transport.timer) clearInterval(transport.timer);
    if (transport.raf) cancelAnimationFrame(transport.raf);
    transport.timer = 0;
    transport.raf = 0;
    transport.cues = [];
    transport.cueIndex = 0;
    HF.audio.stopAll();
  }

  function notesFor(chordId, partIds, state) {
    const voicing = state.voicings[chordId] || {};
    const notes = [];
    partIds.forEach((partId) => {
      const syllableId = voicing[partId];
      if (!syllableId) return;
      const stored = voicing.midi && voicing.midi[partId];
      const oct = state.octave + (state.partOctaves[partId] || 0);
      const midi = Number.isFinite(Number(stored)) ? Number(stored) : HF.theory.midiFor(syllableId, state.key, oct);
      if (midi == null) return;
      notes.push({ partId, syllableId, midi });
    });
    return notes;
  }

  function visibleVoiceParts(state) {
    return HF.state.visibleParts(state).filter((id) => !!state.autoVoices[id]);
  }

  function scheduleChord(chordId, when, seconds) {
    if (!chordId) return;
    const state = HF.state.get();
    const parts = visibleVoiceParts(state);
    if (!parts.length) return;
    const notes = notesFor(chordId, parts, state);
    if (!notes.length) return;
    HF.audio.playParts(notes, {
      pronunciation: state.pronunciation,
      duration: Math.max(0.18, seconds * 0.96),
      when,
    });
  }

  function buildAhead() {
    const live = HF.state.get();
    transport.loop = !!live.loop;
    transport.metronome = !!live.metronome;
    const horizon = HF.audio.context().currentTime + 2;
    let guard = 0;
    while (transport.builtUntil < horizon && guard < 64) {
      guard += 1;
      if (transport.evIndex >= transport.events.length) {
        if (transport.loop && transport.events.length) {
          transport.evIndex = 0;
          transport.beatCursor = 0;
        } else {
          transport.cues.push({ time: transport.builtUntil, kind: "end" });
          transport.builtUntil = Infinity;
          break;
        }
      }
      const ev = transport.events[transport.evIndex];
      const dur = eventBeats(ev, transport.beatsPerBar);
      if (!(dur > 0)) {
        transport.evIndex += 1;
        continue;
      }
      const startBeat = transport.beatCursor;
      const start = transport.builtUntil;
      const chordId = ev.chordId || "";
      const bar = transport.beatsPerBar;
      transport.cues.push({
        time: start,
        kind: "beat",
        beatInBar: ((Math.floor(startBeat) % bar) + bar) % bar,
        countingIn: false,
        progIndex: transport.evIndex,
        chordId,
        eventBeat: 0,
        eventBeats: dur,
        isChordStart: true,
      });
      const endBeat = startBeat + dur;
      const firstClick = Math.ceil(startBeat - 1e-6);
      for (let k = firstClick; k < endBeat - 1e-6; k += 1) {
        const time = start + (k - startBeat) * transport.beatDur;
        const beatInBar = ((k % bar) + bar) % bar;
        transport.cues.push({
          time,
          kind: "beat",
          beatInBar,
          countingIn: false,
          progIndex: transport.evIndex,
          chordId,
          eventBeat: k - startBeat,
          eventBeats: dur,
          isChordStart: false,
        });
        if (transport.metronome) HF.audio.scheduleClick(time, beatInBar === 0);
      }
      if (chordId) scheduleChord(chordId, start, dur * transport.beatDur);
      transport.beatCursor = endBeat;
      transport.builtUntil = start + dur * transport.beatDur;
      transport.evIndex += 1;
    }
  }

  function dispatchDue() {
    const now = HF.audio.context().currentTime + 0.02;
    const rt = HF.runtime;
    while (transport.cueIndex < transport.cues.length && transport.cues[transport.cueIndex].time <= now) {
      const cue = transport.cues[transport.cueIndex];
      transport.cueIndex += 1;
      if (cue.kind === "end") {
        stop();
        return;
      }
      rt.countingIn = !!cue.countingIn;
      rt.beatInBar = cue.beatInBar;
      rt.eventBeat = cue.eventBeat || 0;
      rt.eventBeats = cue.eventBeats || 1;
      if (!cue.countingIn && cue.isChordStart) {
        rt.progIndex = cue.progIndex;
        const state = HF.state.get();
        if (state.currentChordId !== cue.chordId) {
          HF.state.update((s) => { s.currentChordId = cue.chordId; }, { persist: false });
        }
      }
      HF.ui.paintLive();
    }
    if (transport.cueIndex > 80) {
      transport.cues.splice(0, transport.cueIndex);
      transport.cueIndex = 0;
    }
  }

  function frame() {
    if (!transport.running) return;
    dispatchDue();
    if (!transport.running) return;
    transport.raf = requestAnimationFrame(frame);
  }

  async function play() {
    const state = HF.state.get();
    const events = (state.progression || []).filter((ev) => ev && (ev.chordId || ev.empty));
    if (!events.length) return;
    if (transport.running) halt();

    const bpm = clamp(Number(state.bpm) || 80, 40, 220);
    const beatsPerBar = state.timeSignature[0] || 4;
    const beatDur = 60 / bpm;
    const syllables = [];
    events.forEach((ev) => {
      if (!ev.chordId) return;
      const voicing = state.voicings[ev.chordId] || {};
      ["p1", "p2", "p3", "bass"].forEach((part) => {
        if (voicing[part]) syllables.push(voicing[part]);
      });
    });
    const token = transport.playToken + 1;
    transport.playToken = token;
    await HF.audio.prepare(state.pronunciation, syllables);
    if (transport.playToken !== token) return;

    const ctx = HF.audio.unlock();
    const t0 = ctx.currentTime + 0.08;
    const countBeats = state.countIn ? (state.countInBars || 1) * beatsPerBar : 0;

    transport.events = events.map((ev) => ({
      chordId: ev.chordId,
      measures: ev.measures,
      beats: ev.beats,
      section: ev.section || "",
    }));
    transport.beatDur = beatDur;
    transport.beatsPerBar = beatsPerBar;
    transport.loop = !!state.loop;
    transport.metronome = !!state.metronome;
    transport.cues = [];
    transport.cueIndex = 0;
    transport.evIndex = 0;
    transport.beatCursor = 0;
    transport.builtUntil = t0 + countBeats * beatDur;
    transport.running = true;

    for (let i = 0; i < countBeats; i += 1) {
      const time = t0 + i * beatDur;
      transport.cues.push({
        time,
        kind: "beat",
        beatInBar: i % beatsPerBar,
        countingIn: true,
        eventBeat: i,
        eventBeats: countBeats,
        isChordStart: false,
      });
      if (transport.metronome) HF.audio.scheduleClick(time, i % beatsPerBar === 0);
    }

    HF.runtime.playing = true;
    HF.runtime.countingIn = countBeats > 0;
    HF.runtime.beatInBar = -1;
    HF.runtime.progIndex = 0;
    HF.runtime.eventBeat = 0;
    HF.runtime.eventBeats = 1;
    HF.runtime.scrolledIndex = -1;
    HF.state.update((s) => { s.currentChordId = events[0].chordId || ""; }, { persist: false });
    HF.ui.renderAll();

    buildAhead();
    transport.timer = setInterval(buildAhead, 120);
    transport.raf = requestAnimationFrame(frame);
  }

  function stop() {
    const was = transport.running;
    halt();
    HF.runtime.playing = false;
    HF.runtime.countingIn = false;
    HF.runtime.beatInBar = -1;
    HF.runtime.progIndex = 0;
    HF.runtime.eventBeat = 0;
    HF.runtime.eventBeats = 1;
    const state = HF.state.get();
    const first = state.progression[0];
    if (first && was) {
      HF.state.update((s) => { s.currentChordId = first.chordId || ""; }, { persist: true });
    }
    HF.ui.renderAll();
  }

  HF.transport = { play, stop, isPlaying, notesFor };
})(typeof window !== "undefined" ? window : globalThis);
