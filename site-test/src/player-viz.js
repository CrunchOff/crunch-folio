// Petit visualiseur à barres de l'écran du lecteur (canvas 2D), alimenté par un
// AnalyserNode Web Audio. Ne tourne (requestAnimationFrame) que pendant la lecture.

const BARS = 16;
const INK = "#d8f0ff";   // même bleu pâle que l'écran de chargement
const PEAK = "#e95ef3";  // rose du site
const PEAK_FALL = 0.012; // vitesse de chute des crêtes, par image
const SPECTRUM_SHARE = 0.5; // part du spectre affichée (au-delà de ~12 kHz, presque rien)

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {{ start: (analyser: AnalyserNode | null) => void, stop: () => void }}
 */
export function createViz(canvas) {
  const ctx = canvas.getContext("2d");
  const peaks = new Array(BARS).fill(0);
  let raf = 0;
  let data = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // niveaux 0..1 par barre : bandes de plus en plus larges vers les aigus (échelle
  // quadratique, proche de l'oreille), limitées au bas du spectre où est la musique
  function levels(analyser) {
    if (!analyser) return new Array(BARS).fill(0);
    if (!data || data.length !== analyser.frequencyBinCount) data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const usable = data.length * SPECTRUM_SHARE;
    const edge = (b) => Math.floor(usable * (b / BARS) ** 2);
    return Array.from({ length: BARS }, (_, b) => {
      const from = edge(b);
      const to = Math.max(from + 1, edge(b + 1));
      let sum = 0;
      for (let i = from; i < to; i++) sum += data[i] || 0;
      return sum / (to - from) / 255;
    });
  }

  function draw(values) {
    resize();
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    const gap = Math.max(1, Math.round(w / BARS / 5));
    const bw = (w - gap * (BARS - 1)) / BARS;
    const step = Math.max(2, Math.round(h / 10)); // barres « LCD » en segments
    values.forEach((v, i) => {
      const x = i * (bw + gap);
      const bh = Math.max(step / 2, Math.floor((v * h) / step) * step);
      ctx.fillStyle = INK;
      for (let y = h - step; y >= h - bh; y -= step) ctx.fillRect(x, y + 1, bw, step - 1);
      peaks[i] = Math.max(v, peaks[i] - PEAK_FALL);
      ctx.fillStyle = PEAK;
      ctx.fillRect(x, h - Math.max(peaks[i] * h, step / 2) - 2, bw, 2);
    });
  }

  function start(analyser) {
    cancelAnimationFrame(raf);
    const loop = () => {
      draw(levels(analyser));
      raf = requestAnimationFrame(loop);
    };
    loop();
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    peaks.fill(0);
    draw(new Array(BARS).fill(0));
  }

  return { start, stop };
}
