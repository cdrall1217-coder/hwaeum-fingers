(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  // 임시 음색. 녹음이 samples/index.json 에 있으면 그 파일을 쓰고, 없으면 이 음색으로 난다.
  const TIMBRE = {
    "우": { wave: "sine", wave2: "triangle", mix: 0.35, filter: "lowpass", freq: 520, q: 0.8, attack: 0.07, level: 0.22 },
    "두": { wave: "sawtooth", wave2: "sine", mix: 0.55, filter: "lowpass", freq: 980, q: 0.9, attack: 0.012, level: 0.16 },
    "닷": { wave: "square", wave2: "triangle", mix: 0.4, filter: "bandpass", freq: 1600, q: 1.4, attack: 0.004, level: 0.14, maxDur: 0.2 },
    "바": { wave: "sawtooth", wave2: "triangle", mix: 0.45, filter: "lowpass", freq: 1400, q: 1.6, attack: 0.02, level: 0.16 },
  };

  const audio = {
    ctx: null,
    master: null,
    index: null,
    indexPromise: null,
    buffers: new Map(),
    loading: new Map(),
    noise: null,
    voices: {},
    nodes: [],
  };

  function context() {
    if (!audio.ctx) {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.85;
      const comp = audio.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.12;
      audio.master.connect(comp);
      comp.connect(audio.ctx.destination);
    }
    return audio.ctx;
  }

  function unlock() {
    const ctx = context();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function setVolume(value) {
    if (!audio.master) context();
    const v = Math.max(0, Math.min(1, value));
    const t = audio.ctx.currentTime;
    audio.master.gain.cancelScheduledValues(t);
    audio.master.gain.setValueAtTime(audio.master.gain.value, t);
    audio.master.gain.linearRampToValueAtTime(v, t + 0.02);
  }

  function track(node) {
    audio.nodes.push(node);
    if (node.onended !== undefined) {
      node.onended = () => {
        const i = audio.nodes.indexOf(node);
        if (i >= 0) audio.nodes.splice(i, 1);
      };
    }
  }

  function stopAll() {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime;
    Object.keys(audio.voices).forEach((id) => releasePart(id, t));
    audio.nodes.forEach((node) => {
      try { node.stop(t + 0.03); } catch (e) { /* already stopped */ }
    });
    audio.nodes = [];
  }

  function releasePart(partId, when) {
    const prev = audio.voices[partId];
    if (!prev) return;
    const t = when == null ? audio.ctx.currentTime : when;
    try {
      prev.gain.gain.cancelScheduledValues(t);
      const current = Math.max(prev.gain.gain.value || 0.0001, 0.0001);
      prev.gain.gain.setValueAtTime(current, t);
      prev.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    } catch (e) { /* gain already closed */ }
    prev.oscs.forEach((o) => {
      try { o.stop(t + 0.05); } catch (err) { /* already stopped */ }
    });
    audio.voices[partId] = null;
  }

  function noiseBuffer() {
    if (audio.noise) return audio.noise;
    const ctx = context();
    const length = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    audio.noise = buffer;
    return buffer;
  }

  function scheduleClick(when, accent) {
    const ctx = context();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(accent ? 1760 : 1120, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.45 : 0.22, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + (accent ? 0.07 : 0.04));
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(when);
    osc.stop(when + 0.08);
    track(osc);
  }

  function playSynth(midi, when, duration, pronunciation, partId, peak) {
    const ctx = context();
    const tone = TIMBRE[pronunciation] || TIMBRE["우"];
    const dur = tone.maxDur ? Math.min(duration, tone.maxDur) : duration;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const mix = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = tone.wave;
    osc2.type = tone.wave2;
    osc.frequency.setValueAtTime(freq, when);
    osc2.frequency.setValueAtTime(freq, when);
    if (pronunciation === "두") {
      osc.frequency.setValueAtTime(freq * 1.08, when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.06);
    }
    mix.gain.value = tone.mix;
    filter.type = tone.filter;
    filter.frequency.setValueAtTime(tone.freq, when);
    filter.Q.setValueAtTime(tone.q, when);

    const level = (peak == null ? tone.level : peak);
    const attack = tone.attack;
    const release = Math.min(0.12, dur * 0.35);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(level, 0.0001), when + attack);
    gain.gain.setValueAtTime(Math.max(level * 0.85, 0.0001), when + Math.max(attack, dur - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    osc2.connect(mix);
    mix.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);

    if (pronunciation === "닷") {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer();
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, when);
      ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
      noise.connect(ng);
      ng.connect(audio.master);
      noise.start(when);
      noise.stop(when + 0.08);
      track(noise);
    }

    osc.start(when);
    osc2.start(when);
    osc.stop(when + dur + 0.02);
    osc2.stop(when + dur + 0.02);
    track(osc);
    track(osc2);

    if (partId) {
      releasePart(partId, when);
      audio.voices[partId] = { gain, oscs: [osc, osc2] };
    }
  }

  function loadIndex() {
    if (!audio.indexPromise) {
      audio.indexPromise = fetch("samples/index.json", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : {}))
        .then((data) => { audio.index = data || {}; })
        .catch(() => { audio.index = {}; });
    }
    return audio.indexPromise;
  }

  function sampleEntry(pronunciation, syllableId) {
    const block = audio.index && audio.index.pronunciations && audio.index.pronunciations[pronunciation];
    if (!block || !block.files) return null;
    const file = block.files[syllableId];
    if (!file) return null;
    return { block, file };
  }

  async function bufferFor(pronunciation, syllableId) {
    const entry = sampleEntry(pronunciation, syllableId);
    if (!entry) return null;
    const key = pronunciation + "/" + entry.file;
    if (audio.buffers.has(key)) return audio.buffers.get(key);
    if (audio.loading.has(key)) return audio.loading.get(key);
    const task = fetch("samples/" + entry.file)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((raw) => (raw ? context().decodeAudioData(raw) : null))
      .then((buf) => {
        audio.buffers.set(key, buf);
        audio.loading.delete(key);
        return buf;
      })
      .catch(() => {
        audio.buffers.set(key, null);
        audio.loading.delete(key);
        return null;
      });
    audio.loading.set(key, task);
    return task;
  }

  async function prepare(pronunciation, syllableIds) {
    await loadIndex();
    const unique = Array.from(new Set(syllableIds.filter(Boolean)));
    await Promise.all(unique.map((id) => bufferFor(pronunciation, id)));
  }

  function recordedMidi(pronunciation, syllableId) {
    const entry = sampleEntry(pronunciation, syllableId);
    if (!entry) return null;
    const key = HF.theory.keyById(entry.block.referenceKey || "C");
    const oct = entry.block.referenceOctave == null ? 4 : entry.block.referenceOctave;
    const syl = HF.theory.syllableById(syllableId);
    if (!syl) return null;
    return (oct + 1) * 12 + key.pc + syl.pc;
  }

  function playSample(buf, midi, recorded, when, duration, partId, peak) {
    const ctx = context();
    const rate = Math.pow(2, (midi - recorded) / 12);
    if (rate < 0.45 || rate > 3) return false;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, when);
    const level = peak == null ? 0.8 : peak;
    const release = Math.min(0.15, duration * 0.3);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(level, when + 0.02);
    gain.gain.setValueAtTime(Math.max(level, 0.0001), when + Math.max(0.02, duration - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(gain);
    gain.connect(audio.master);
    src.start(when);
    src.stop(when + duration + 0.02);
    track(src);
    if (partId) {
      releasePart(partId, when);
      audio.voices[partId] = { gain, oscs: [src] };
    }
    return true;
  }

  function playNote(opts) {
    const ctx = unlock();
    const when = opts.when == null ? ctx.currentTime + 0.02 : opts.when;
    const duration = opts.duration || 1.2;
    const pronunciation = opts.pronunciation || "우";
    const entry = sampleEntry(pronunciation, opts.syllableId);
    const buf = entry ? audio.buffers.get(pronunciation + "/" + entry.file) : null;
    const recorded = recordedMidi(pronunciation, opts.syllableId);
    if (buf && recorded != null) {
      const used = playSample(buf, opts.midi, recorded, when, duration, opts.partId, opts.peak);
      if (used) return;
    }
    playSynth(opts.midi, when, duration, pronunciation, opts.partId, opts.peak);
  }

  function playParts(notes, opts) {
    const n = Math.max(1, notes.length);
    const peak = 0.2 / Math.sqrt(n);
    notes.forEach((note, i) => {
      playNote({
        midi: note.midi,
        syllableId: note.syllableId,
        partId: note.partId,
        pronunciation: opts.pronunciation,
        duration: opts.duration,
        when: (opts.when == null ? context().currentTime + 0.02 : opts.when) + i * 0.012,
        peak,
      });
    });
  }

  HF.audio = {
    unlock,
    setVolume,
    scheduleClick,
    stopAll,
    prepare,
    playNote,
    playParts,
    context,
  };
})(typeof window !== "undefined" ? window : globalThis);
