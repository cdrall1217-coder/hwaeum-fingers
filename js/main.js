(function (root) {
  "use strict";

  const HF = root.HF;
  HF.state.load();
  HF.ui.init();

  let armed = false;
  document.addEventListener("pointerdown", () => {
    HF.audio.unlock();
    if (!armed) {
      armed = true;
      HF.audio.setVolume(HF.state.get().volume);
    }
  }, { passive: true });
})(typeof window !== "undefined" ? window : globalThis);
