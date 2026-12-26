// The sound card's loudspeaker. The original mixer makes 8-bit samples at the card's rate, a few hundredths of a second at
// a time (port/platform/pc.c: run_card). Here they become one stream at the rate of the device.
// WebKit can freeze the page in resume() for as long as the sound had been playing before suspend() (seen in WebKit for
// Linux; its test build calls itself Safari on a Mac). There the sound just runs dry in a pause, after a tenth of a second.
const NEVER_SUSPEND = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);

export class Audio {
  constructor() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    this.context = Context ? new Context({ latencyHint: 'interactive' }) : null;
    this.paused = false;
    this.playing = new Set();
    this.reset();
    if (!this.context) return;
    this.output = this.context.createGain();
    this.output.connect(this.context.destination);
  }

  reset() {
    this.next = 0;          // when the last piece is over, in samples of the device
    this.at = 0;            // where the next output sample lies after the last input sample
    this.last = [0, 0];
    this.rate = 0;
    this.sent = 0;          // bytes, for the checks
    this.late = 0;          // how often the stream had run dry
  }

  /** Browsers start the sound only after the player did something. */
  unlock() {
    if (this.context && !this.paused && this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  setMaster(volume, muted) {
    if (this.output) this.output.gain.value = muted ? 0 : volume;
  }

  pause(on) {
    this.paused = on;
    if (!this.context) return;
    if (on) this.suspend();
    else if (!NEVER_SUSPEND || this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  suspend() {
    if (!NEVER_SUSPEND) this.context.suspend().catch(() => {});
  }

  get runs() { return this.context?.state === 'running'; }

  /** A whole .wav file beside the game's own sound, also while the game waits. */
  async sample(wav) {
    if (!this.context) return null;
    const buffer = await this.context.decodeAudioData(wav);
    const waits = this.paused;
    if (waits || !this.runs) await this.context.resume();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    source.start();
    source.addEventListener('ended', () => { if (this.paused) this.suspend(); });
    return buffer.duration;
  }

  /** Bytes of the card that have not been heard yet; -1 when nothing plays them. */
  queued() {
    if (!this.runs) return -1;
    if (!this.rate) return 0;
    const samples = Math.max(0, this.next - this.context.currentTime * this.context.sampleRate);
    return Math.round((samples * this.rate) / this.context.sampleRate) * this.channels;
  }

  play(bytes, rate, channels) {
    if (!this.runs) return;
    const c = this.context;
    if (rate !== this.rate || channels !== this.channels) {
      Object.assign(this, { rate, channels, at: 0, last: [0, 0] });
    }
    const frames = bytes.length / channels;
    const step = rate / c.sampleRate;
    const length = Math.max(1, Math.ceil((frames - this.at) / step));
    const buffer = c.createBuffer(channels, length, c.sampleRate);
    let at = this.at;
    for (let channel = 0; channel < channels; channel++) {
      const to = buffer.getChannelData(channel);
      const sample = (i) => (i < 0 ? this.last[channel] : (bytes[i * channels + channel] - 128) / 128);
      at = this.at;
      for (let i = 0; i < length; i++, at += step) {
        const n = Math.floor(at);           // between sample n - 1 and n: a piece ends where the next one begins
        const part = at - n;
        const a = sample(n - 1);
        to[i] = a + (sample(Math.min(n, frames - 1)) - a) * part;
      }
      this.last[channel] = sample(frames - 1);
    }
    this.at = at - frames;
    const now = Math.ceil(c.currentTime * c.sampleRate);
    if (this.next < now) {
      if (this.next) this.late++;
      this.next = now + Math.round(c.sampleRate * 0.01);
    }
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    source.start(this.next / c.sampleRate);
    this.playing.add(source);
    source.onended = () => { this.playing.delete(source); source.disconnect(); };
    this.next += length;
    this.sent += bytes.length;
  }

  /** The card was stopped: what it has not played yet is not heard. */
  stop() {
    for (const source of this.playing) {
      try { source.stop(); } catch { /* it had ended */ }
    }
    this.playing.clear();
    this.next = 0;
    this.last = [0, 0];
    this.at = 0;
  }
}
