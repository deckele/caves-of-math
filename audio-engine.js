/**
 * Caves of Math — Procedural Web Audio Engine
 * Zero external audio files, zero licensing risk, 100% offline, identical across PWA, Android & iOS.
 * - Starts cozy crystal-cave music immediately on launch (with automatic gesture unlock fallback for browsers)
 * - Contextual SFX: attack whoosh, confetti celebration, crisp confirm click, soft taps, streak hit chimes
 */
(function initCavesAudio() {
    if (window.CavesAudio) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;

    let ctx = null;
    let masterGain = null;
    let sfxGain = null;
    let musicGain = null;
    let noiseBuffer = null;

    let sfxEnabled = true;
    let musicEnabled = true;
    let appActive = !document.hidden;

    // Cozy crystal-cave adventure loop (~104 BPM, 8th-note grid = 288ms)
    const STEP_MS = 288;
    let musicTimer = null;
    let musicStep = 0;

    const N = {
        C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
        C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
        C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
        C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98
    };

    // 64-step (8-bar) playful, warm storybook crystal-cave melody
    const MELODY = [
        // Bar 1 (C)
        N.E5, 0, N.G5, N.A5, N.C6, 0, N.G5, N.E5,
        // Bar 2 (Am7)
        N.D5, 0, N.E5, 0, N.C5, 0, N.A4, 0,
        // Bar 3 (Fmaj7)
        N.C5, 0, N.E5, N.G5, N.A5, 0, N.G5, N.E5,
        // Bar 4 (G6)
        N.D5, 0, N.E5, 0, N.G5, 0, 0, 0,
        // Bar 5 (C)
        N.G5, 0, N.A5, N.G5, N.C6, 0, N.E6, 0,
        // Bar 6 (Em7)
        N.D6, 0, N.B5, 0, N.G5, 0, N.E5, 0,
        // Bar 7 (Dm7 -> G)
        N.F5, 0, N.E5, N.D5, N.G5, 0, N.D5, N.E5,
        // Bar 8 (C resolve + sparkle)
        N.C5, 0, N.G5, 0, N.C6, 0, 0, 0
    ];

    // Warm marimba bass pulse
    const BASS = [
        N.C3, 0, 0, 0, N.G3, 0, N.E3, 0,
        N.A3, 0, 0, 0, N.E3, 0, 0, 0,
        N.F3, 0, 0, 0, N.C4, 0, N.A3, 0,
        N.G3, 0, 0, 0, N.D3, 0, N.G3, 0,
        N.C3, 0, 0, 0, N.G3, 0, N.E3, 0,
        N.E3, 0, 0, 0, N.B3, 0, N.G3, 0,
        N.D3, 0, 0, 0, N.G3, 0, N.B3, 0,
        N.C3, 0, 0, 0, N.G3, 0, 0, 0
    ];

    // Soft harmony chords on downbeats (bar starts)
    const CHORDS = {
        0: [N.C4, N.E4, N.G4],
        8: [N.A3, N.C4, N.E4],
        16: [N.F3, N.A3, N.C4],
        24: [N.G3, N.B3, N.D4],
        32: [N.C4, N.E4, N.G4],
        40: [N.E4, N.G4, N.B4],
        48: [N.D4, N.F4, N.A4],
        52: [N.G3, N.B3, N.D4],
        56: [N.C4, N.E4, N.G4]
    };

    function ensureNoiseBuffer() {
        if (!ctx || noiseBuffer) return noiseBuffer;
        const length = Math.floor(ctx.sampleRate * 0.5);
        const buf = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buf;
        return noiseBuffer;
    }

    function ensureContext() {
        if (!AudioCtx) return null;
        if (!ctx) {
            try {
                ctx = new AudioCtx();
                masterGain = ctx.createGain();
                masterGain.gain.value = 1.0;
                masterGain.connect(ctx.destination);

                sfxGain = ctx.createGain();
                sfxGain.gain.value = sfxEnabled ? 0.34 : 0;
                sfxGain.connect(masterGain);

                musicGain = ctx.createGain();
                musicGain.gain.value = musicEnabled ? 0.16 : 0;
                musicGain.connect(masterGain);

                ensureNoiseBuffer();
            } catch {
                ctx = null;
                return null;
            }
        }
        return ctx;
    }

    function playTone(dest, freq, startOffset, duration, {
        type = 'sine',
        peak = 0.5,
        attack = 0.01,
        endFreq = null,
        shimmer = false
    } = {}) {
        if (!ctx || !dest || !freq) return;
        const now = ctx.currentTime + startOffset;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + attack);
        env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(env);
        env.connect(dest);
        osc.start(now);
        osc.stop(now + duration + 0.025);

        if (shimmer) {
            const overtone = ctx.createOscillator();
            const overEnv = ctx.createGain();
            overtone.type = 'triangle';
            overtone.frequency.setValueAtTime(freq * 2, now);
            overEnv.gain.setValueAtTime(0.0001, now);
            overEnv.gain.linearRampToValueAtTime(peak * 0.2, now + attack);
            overEnv.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.6);
            overtone.connect(overEnv);
            overEnv.connect(dest);
            overtone.start(now);
            overtone.stop(now + duration * 0.65 + 0.02);
        }
    }

    function playFilteredNoise(dest, startOffset, duration, {
        filterType = 'bandpass',
        startFreq = 400,
        peakFreq = 2200,
        endFreq = 500,
        q = 2.0,
        peak = 0.5,
        attack = 0.03
    } = {}) {
        if (!ctx || !dest) return;
        const buf = ensureNoiseBuffer();
        if (!buf) return;

        const now = ctx.currentTime + startOffset;
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.Q.setValueAtTime(q, now);
        filter.frequency.setValueAtTime(startFreq, now);
        if (peakFreq && peakFreq !== startFreq) {
            filter.frequency.exponentialRampToValueAtTime(peakFreq, now + duration * 0.42);
        }
        filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + duration);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + attack);
        env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(filter);
        filter.connect(env);
        env.connect(dest);
        src.start(now);
        src.stop(now + duration + 0.02);
    }

    function tickMusic() {
        if (!ctx || !musicEnabled || !appActive) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
            return;
        }
        if (ctx.state !== 'running') return;

        const idx = musicStep % MELODY.length;
        const melFreq = MELODY[idx];
        const bassFreq = BASS[idx];
        const chord = CHORDS[idx];

        if (chord) {
            chord.forEach((f) => {
                playTone(musicGain, f, 0, 1.05, {
                    type: 'sine',
                    peak: 0.14,
                    attack: 0.05
                });
            });
        }
        if (melFreq) {
            playTone(musicGain, melFreq, 0, 0.42, {
                type: 'sine',
                peak: 0.48,
                attack: 0.012,
                shimmer: true
            });
        }
        if (bassFreq) {
            playTone(musicGain, bassFreq, 0, 0.62, {
                type: 'triangle',
                peak: 0.34,
                attack: 0.02
            });
        }
        musicStep = (musicStep + 1) % MELODY.length;
    }

    function startMusicLoop() {
        if (!musicEnabled || !appActive) return;
        const audio = ensureContext();
        if (!audio) return;

        if (!musicTimer) {
            musicTimer = window.setInterval(tickMusic, STEP_MS);
        }

        if (audio.state === 'suspended') {
            audio.resume().then(() => {
                if (musicEnabled && appActive && audio.state === 'running') {
                    tickMusic();
                }
            }).catch(() => {});
        } else if (audio.state === 'running' && musicStep === 0) {
            // Play downbeat immediately instead of waiting a full interval
            tickMusic();
        }
    }

    function stopMusicLoop() {
        if (musicTimer) {
            window.clearInterval(musicTimer);
            musicTimer = null;
        }
    }

    function unlockAndSyncAudio() {
        const audio = ensureContext();
        if (!audio) return;
        if (audio.state === 'suspended' && appActive) {
            audio.resume().then(() => {
                if (musicEnabled && appActive) startMusicLoop();
            }).catch(() => {});
        } else if (musicEnabled && appActive && !musicTimer) {
            startMusicLoop();
        }
    }

    // Gesture fallback for web browsers that block autoplay before the first tap
    ['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
        window.addEventListener(evt, unlockAndSyncAudio, { passive: true, capture: true });
    });

    function play(name, opts = {}) {
        if (!sfxEnabled || !appActive) return;
        const audio = ensureContext();
        if (!audio) return;
        if (audio.state === 'suspended') {
            audio.resume().catch(() => {});
        }

        switch (name) {
            case 'tap':
                playTone(sfxGain, 640, 0, 0.042, { type: 'sine', peak: 0.24, attack: 0.004, endFreq: 720 });
                break;

            case 'confirm':
                // Crisp, pleasant small click for green primary confirm / attack buttons
                playTone(sfxGain, 840, 0, 0.052, { type: 'triangle', peak: 0.36, attack: 0.003, endFreq: 1180 });
                playFilteredNoise(sfxGain, 0, 0.024, {
                    filterType: 'highpass',
                    startFreq: 2400,
                    peakFreq: 2400,
                    endFreq: 1800,
                    q: 1.0,
                    peak: 0.18,
                    attack: 0.002
                });
                break;

            case 'clear':
                playTone(sfxGain, 370, 0, 0.068, { type: 'triangle', peak: 0.28, attack: 0.004, endFreq: 245 });
                break;

            case 'whoosh':
                // Crisp air-slash / spell-cast whoosh synced with hero attack animation
                playFilteredNoise(sfxGain, 0, 0.24, {
                    filterType: 'bandpass',
                    startFreq: 320,
                    peakFreq: 2500,
                    endFreq: 520,
                    q: 2.2,
                    peak: 0.72,
                    attack: 0.035
                });
                playTone(sfxGain, 260, 0, 0.18, {
                    type: 'sine',
                    peak: 0.22,
                    attack: 0.02,
                    endFreq: 540
                });
                break;

            case 'correct': {
                // Sparkling crystal impact chime with subtle streak pitch climb
                const streak = Math.min(5, Math.max(0, Number(opts.streak) || 0));
                const mult = Math.pow(2, streak / 12);
                playTone(sfxGain, N.C5 * mult, 0, 0.14, { type: 'sine', peak: 0.52, shimmer: true });
                playTone(sfxGain, N.E5 * mult, 0.055, 0.16, { type: 'sine', peak: 0.55, shimmer: true });
                playTone(sfxGain, N.G5 * mult, 0.11, 0.24, { type: 'sine', peak: 0.6, shimmer: true });
                break;
            }

            case 'wrong':
                // Soft, friendly wooden bonk (never harsh)
                playTone(sfxGain, 250, 0, 0.13, { type: 'triangle', peak: 0.44, endFreq: 190 });
                playTone(sfxGain, 185, 0.1, 0.18, { type: 'triangle', peak: 0.36, endFreq: 148 });
                break;

            case 'remind':
                playTone(sfxGain, N.E5, 0, 0.16, { type: 'sine', peak: 0.35, shimmer: true });
                playTone(sfxGain, N.G5, 0.06, 0.18, { type: 'sine', peak: 0.35, shimmer: true });
                playTone(sfxGain, N.B5, 0.12, 0.24, { type: 'sine', peak: 0.36, shimmer: true });
                break;

            case 'monsterDefeat':
                [N.C5, N.E5, N.G5, N.C6].forEach((freq, i) => {
                    playTone(sfxGain, freq, i * 0.065, 0.3, { type: 'sine', peak: 0.58, shimmer: true });
                });
                break;

            case 'confetti':
                // Short celebratory party-popper POP + sparkling victory chime (used everywhere confetti appears!)
                playFilteredNoise(sfxGain, 0, 0.055, {
                    filterType: 'bandpass',
                    startFreq: 1400,
                    peakFreq: 3200,
                    endFreq: 900,
                    q: 1.4,
                    peak: 0.65,
                    attack: 0.004
                });
                playTone(sfxGain, 240, 0, 0.06, { type: 'sine', peak: 0.48, attack: 0.003, endFreq: 760 });
                [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((freq, i) => {
                    playTone(sfxGain, freq, 0.055 + i * 0.062, 0.34, {
                        type: 'sine',
                        peak: 0.54,
                        attack: 0.008,
                        shimmer: true
                    });
                });
                playTone(sfxGain, N.G6, 0.38, 0.32, { type: 'triangle', peak: 0.28, attack: 0.01 });
                break;

            default:
                break;
        }
    }

    function setSfxEnabled(enabled) {
        sfxEnabled = Boolean(enabled);
        if (sfxGain && ctx) {
            sfxGain.gain.setTargetAtTime(sfxEnabled ? 0.34 : 0, ctx.currentTime, 0.02);
        }
    }

    function setMusicEnabled(enabled) {
        musicEnabled = Boolean(enabled);
        if (musicGain && ctx) {
            musicGain.gain.setTargetAtTime(musicEnabled ? 0.16 : 0, ctx.currentTime, 0.04);
        }
        if (musicEnabled && appActive) {
            startMusicLoop();
        } else {
            stopMusicLoop();
        }
    }

    function setAppActive(active) {
        appActive = Boolean(active);
        if (!ctx) return;
        if (!appActive) {
            stopMusicLoop();
            if (ctx.state === 'running') {
                ctx.suspend().catch(() => {});
            }
        } else {
            if (ctx.state === 'suspended' && (musicEnabled || sfxEnabled)) {
                ctx.resume().then(() => {
                    if (musicEnabled) startMusicLoop();
                }).catch(() => {});
            } else if (musicEnabled) {
                startMusicLoop();
            }
        }
    }

    window.CavesAudio = {
        play,
        unlock: unlockAndSyncAudio,
        startMusic: startMusicLoop,
        setSfxEnabled,
        setMusicEnabled,
        setAppActive,
        isSfxEnabled: () => sfxEnabled,
        isMusicEnabled: () => musicEnabled
    };
})();
