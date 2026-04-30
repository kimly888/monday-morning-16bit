export const audio = {
  context: null,
  hum: null,
  gain: null,
  start() {
    if (this.context) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.gain = this.context.createGain();
    this.gain.gain.value = 0.0001;
    this.hum = this.context.createOscillator();
    this.hum.type = "triangle";
    this.hum.frequency.value = 74;
    this.hum.connect(this.gain);
    this.gain.connect(this.context.destination);
    this.hum.start();
  },
  update(chaos) {
    if (!this.context || !this.gain || !this.hum) return;
    this.gain.gain.setTargetAtTime(0.008 + chaos * 0.028, this.context.currentTime, 0.08);
    this.hum.frequency.setTargetAtTime(74 + chaos * 42, this.context.currentTime, 0.08);
  },
  blip(type) {
    if (!this.context) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    osc.type = "square";
    const frequencies = {
      start: 180,
      step: 260,
      resolve: 420,
      win: 620
    };
    osc.frequency.value = frequencies[type] ?? 220;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(type === "win" ? 0.11 : 0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (type === "win" ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + (type === "win" ? 0.34 : 0.18));
  }
};
