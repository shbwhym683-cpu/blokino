/* Blokino — all sound is generated with the Web Audio API (no audio files). */
(function (root) {
  'use strict';

  var ctx = null;
  var master = null;
  var sfxBus = null;
  var musicBus = null;
  var sfxOn = true;
  var musicOn = true;
  var musicTimer = null;
  var musicNodes = [];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = sfxOn ? 0.85 : 0;
    sfxBus.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = musicOn ? 0.22 : 0;
    musicBus.connect(master);
    return ctx;
  }

  function tone(freq, when, dur, type, gain, bus, glideTo) {
    if (!ctx) return;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, when);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(when);
    o.stop(when + dur + 0.02);
  }

  function noise(when, dur, gain, freq, q) {
    if (!ctx) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 1400;
    f.Q.value = q || 1.2;
    var g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(when);
  }

  var api = {
    unlock: function () { ensure(); },

    setSfx: function (on) {
      sfxOn = !!on;
      if (sfxBus) sfxBus.gain.value = sfxOn ? 0.85 : 0;
    },
    setMusic: function (on) {
      musicOn = !!on;
      if (musicBus) musicBus.gain.value = musicOn ? 0.22 : 0;
      if (musicOn) api.startMusic(); else api.stopMusic();
    },
    sfxEnabled: function () { return sfxOn; },
    musicEnabled: function () { return musicOn; },

    pick: function () {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      tone(520, t, 0.07, 'sine', 0.22, null, 900);
    },
    place: function () {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      noise(t, 0.06, 0.16, 1800, 2.5);
      tone(190, t, 0.09, 'triangle', 0.22, null, 120);
    },
    invalid: function () {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      tone(150, t, 0.16, 'sine', 0.3, null, 92);
    },
    clear: function (lines) {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      var scale = [523.25, 659.25, 783.99, 987.77, 1174.66];
      var n = Math.min(scale.length, 2 + (lines || 1));
      for (var i = 0; i < n; i++) tone(scale[i], t + i * 0.055, 0.22, 'triangle', 0.2);
      noise(t, 0.18, 0.1, 2600, 1.5);
    },
    jingle: function () {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) tone(notes[i], t + i * 0.09, 0.3, 'triangle', 0.18);
      noise(t + 0.05, 0.25, 0.08, 3000, 1.2);
    },
    skinSound: function (name) {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      if (name === 'sea') { noise(t, 0.5, 0.12, 900, 0.7); tone(320, t, 0.5, 'sine', 0.12, null, 220); }
      else if (name === 'space') { tone(880, t, 0.6, 'sine', 0.14, null, 1320); tone(440, t + 0.1, 0.5, 'sine', 0.1); }
      else if (name === 'bear') { tone(300, t, 0.2, 'triangle', 0.2, null, 380); tone(380, t + 0.12, 0.2, 'triangle', 0.16); }
      else { tone(440, t, 0.3, 'triangle', 0.15); }
    },
    gameover: function () {
      if (!ensure() || !sfxOn) return;
      var t = ctx.currentTime;
      tone(392, t, 0.35, 'sine', 0.18);
      tone(311.13, t + 0.22, 0.5, 'sine', 0.16);
    },

    startMusic: function () {
      if (!ensure() || !musicOn || musicTimer) return;
      var chords = [
        [196.0, 246.94, 293.66],
        [174.61, 220.0, 261.63],
        [146.83, 196.0, 246.94],
        [174.61, 220.0, 261.63]
      ];
      var bar = 3.2;
      function schedule() {
        if (!ctx) return;
        var t0 = ctx.currentTime + 0.08;
        for (var b = 0; b < chords.length; b++) {
          var at = t0 + b * bar;
          for (var i = 0; i < chords[b].length; i++) {
            var o = ctx.createOscillator();
            var g = ctx.createGain();
            var f = ctx.createBiquadFilter();
            o.type = i === 0 ? 'triangle' : 'sine';
            o.frequency.value = chords[b][i] * (i === 2 ? 2 : 1);
            f.type = 'lowpass';
            f.frequency.value = 1400;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.linearRampToValueAtTime(0.09, at + 0.6);
            g.gain.linearRampToValueAtTime(0.0001, at + bar - 0.1);
            o.connect(f); f.connect(g); g.connect(musicBus);
            o.start(at); o.stop(at + bar);
            musicNodes.push(o);
          }
        }
        musicTimer = setTimeout(schedule, bar * chords.length * 1000 - 120);
      }
      schedule();
    },
    stopMusic: function () {
      if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
      for (var i = 0; i < musicNodes.length; i++) {
        try { musicNodes[i].stop(); } catch (e) {}
      }
      musicNodes.length = 0;
    }
  };

  root.BlokinoAudio = api;
})(typeof self !== 'undefined' ? self : this);
