(function (root) {
  "use strict";

  const HF = root.HF = root.HF || {};

  const QUALITY_ALIAS = {
    "7": "7",
    m: "min",
    min: "min",
    m7: "min7",
    min7: "min7",
    M7: "maj7",
    maj7: "maj7",
    maj: "maj",
    dim: "dim",
  };

  function roundBeat(n) {
    return Math.round(n * 1000) / 1000;
  }

  function chordIdFromToken(token) {
    const text = String(token || "").trim();
    if (!text) return "";
    const dashed = text.match(/^([1-7])-([A-Za-z0-9]+)$/);
    if (dashed) {
      const quality = QUALITY_ALIAS[dashed[2]] || dashed[2];
      if (HF.theory.QUALITIES[quality]) return HF.theory.chordIdentity(Number(dashed[1]), quality).id;
    }
    if (HF.theory.chordById(text, [])) return text;
    const compact = text.match(/^([1-7])(maj7|min7|m7|M7|dim|maj|min|m|7)$/);
    if (compact) {
      const quality = QUALITY_ALIAS[compact[2]] || compact[2];
      if (HF.theory.QUALITIES[quality]) return HF.theory.chordIdentity(Number(compact[1]), quality).id;
    }
    return text;
  }

  function parsePiece(piece) {
    const matched = String(piece || "").trim().match(/^([^+()\s]+)\(([0-9]+(?:\.[0-9]+)?)\)$/);
    if (matched) {
      return {
        chordId: chordIdFromToken(matched[1]),
        beats: roundBeat(Number(matched[2])),
        explicit: true,
      };
    }
    return { chordId: chordIdFromToken(piece), beats: null, explicit: false };
  }

  function beatShares(pieces, beatsPerBar) {
    const explicit = pieces.some((piece) => piece.explicit);
    if (!explicit) {
      const shares = [];
      let used = 0;
      pieces.forEach((piece, index) => {
        if (index === pieces.length - 1) shares.push(roundBeat(beatsPerBar - used));
        else {
          const share = roundBeat(beatsPerBar / pieces.length);
          shares.push(share);
          used += share;
        }
      });
      return shares;
    }
    const specified = pieces.reduce((sum, piece) => sum + (piece.explicit ? piece.beats : 0), 0);
    const openCount = pieces.filter((piece) => !piece.explicit).length;
    const rest = Math.max(0, roundBeat(beatsPerBar - specified));
    const openBeats = [];
    let used = 0;
    for (let i = 0; i < openCount; i += 1) {
      if (i === openCount - 1) openBeats.push(roundBeat(rest - used));
      else {
        const share = roundBeat(rest / openCount);
        openBeats.push(share);
        used += share;
      }
    }
    let openIndex = 0;
    return pieces.map((piece) => {
      if (piece.explicit) return piece.beats;
      const beats = openBeats[openIndex];
      openIndex += 1;
      return beats;
    });
  }

  function parseMeasure(token, beatsPerBar, songId, index) {
    if (token === "_") {
      return [{
        id: songId + "-" + index + "-0",
        chordId: "",
        empty: true,
        measures: 1,
        beats: 0,
        section: "",
      }];
    }
    const pieces = String(token).split("+").map(parsePiece).filter((piece) => piece.chordId);
    if (!pieces.length) return [];
    const whole = pieces.length === 1 && !pieces[0].explicit;
    const shares = whole ? [0] : beatShares(pieces, beatsPerBar);
    return pieces.map((piece, pieceIndex) => ({
      id: songId + "-" + index + "-" + pieceIndex,
      chordId: piece.chordId,
      empty: false,
      measures: whole ? 1 : 0,
      beats: whole ? 0 : shares[pieceIndex],
      section: "",
    })).filter((ev) => ev.measures > 0 || ev.beats > 0);
  }

  function parseProgression(text, beatsPerBar, songId) {
    const tokens = String(text || "").trim().split(/\s+/).filter(Boolean);
    const events = [];
    tokens.forEach((token, index) => {
      parseMeasure(token, beatsPerBar, songId, index).forEach((ev) => events.push(ev));
    });
    return events;
  }

  function meterOf(text) {
    const matched = String(text || "").match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!matched) return [4, 4];
    return [Number(matched[1]), Number(matched[2])];
  }

  function prepare(song) {
    const timeSignature = meterOf(song.meter);
    const progression = parseProgression(song.progression, timeSignature[0], song.id);
    const listed = String(song.chords || "").split(",").map((item) => chordIdFromToken(item.trim())).filter(Boolean);
    const enabled = [];
    listed.forEach((id) => {
      if (enabled.indexOf(id) === -1) enabled.push(id);
    });
    progression.forEach((ev) => {
      if (ev.chordId && enabled.indexOf(ev.chordId) === -1) enabled.push(ev.chordId);
    });
    return {
      id: song.id,
      kind: "song",
      title: song.title,
      grade: song.grade || "",
      publisher: song.publisher || "",
      difficulty: song.difficulty || "",
      needsPlaybackReview: !!song.needsPlaybackReview,
      key: song.key,
      timeSignature,
      bpm: song.bpm == null || song.bpm === "" ? null : Number(song.bpm),
      enabledChordIds: enabled,
      progression,
      customChords: [],
    };
  }

  HF.songs = {
    chordIdFromToken,
    parseProgression,
    prepare,
  };
})(typeof window !== "undefined" ? window : globalThis);
