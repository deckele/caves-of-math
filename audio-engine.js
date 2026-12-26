/**
 * Caves of Math — Procedural Web Audio Engine
 * Zero external audio files, zero licensing risk, 100% offline, identical across PWA, Android & iOS.
 * - 4 distinct scene music themes: menu (calm), adventure (upbeat), house (whimsical magic), postrun (warm victory)
 * - Contextual SFX: mellow bubble BLUP for number keys, crisp green-button confirm click,
 *   attack whoosh, streak hit chimes, and celebratory confetti fanfare with warm clapping applause.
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

    let currentTheme = 'menu';
    let musicTimer = null;
    let musicStep = 0;

    const N = {
        C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
        C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
        C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
        C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98
    };

    const THEMES = {
        // 1. Calm cozy crystal-cave theme (Character Creator, Cave Map, Settings, Stats from menu)
        menu: {
            stepMs: 288, // ~104 BPM
            gain: 0.16,
            melody: [
                N.E5, 0, N.G5, N.A5, N.C6, 0, N.G5, N.E5,
                N.D5, 0, N.E5, 0, N.C5, 0, N.A4, 0,
                N.C5, 0, N.E5, N.G5, N.A5, 0, N.G5, N.E5,
                N.D5, 0, N.E5, 0, N.G5, 0, 0, 0,
                N.G5, 0, N.A5, N.G5, N.C6, 0, N.E6, 0,
                N.D6, 0, N.B5, 0, N.G5, 0, N.E5, 0,
                N.F5, 0, N.E5, N.D5, N.G5, 0, N.D5, N.E5,
                N.C5, 0, N.G5, 0, N.C6, 0, 0, 0
            ],
            bass: [
                N.C3, 0, 0, 0, N.G3, 0, N.E3, 0,
                N.A3, 0, 0, 0, N.E3, 0, 0, 0,
                N.F3, 0, 0, 0, N.C4, 0, N.A3, 0,
                N.G3, 0, 0, 0, N.D3, 0, N.G3, 0,
                N.C3, 0, 0, 0, N.G3, 0, N.E3, 0,
                N.E3, 0, 0, 0, N.B3, 0, N.G3, 0,
                N.D3, 0, 0, 0, N.G3, 0, N.B3, 0,
                N.C3, 0, 0, 0, N.G3, 0, 0, 0
            ],
            chords: {
                0: [N.C4, N.E4, N.G4],
                8: [N.A3, N.C4, N.E4],
                16: [N.F3, N.A3, N.C4],
                24: [N.G3, N.B3, N.D4],
                32: [N.C4, N.E4, N.G4],
                40: [N.E4, N.G4, N.B4],
                48: [N.D4, N.F4, N.A4],
                52: [N.G3, N.B3, N.D4],
                56: [N.C4, N.E4, N.G4]
            },
            melodyDur: 0.42,
            shaker: false
        },

        // 2. Upbeat, bouncy cave adventure march (Active journey phase)
        adventure: {
            stepMs: 236, // ~127 BPM
            gain: 0.16,
            melody: [
                // Bar 1 (G)
                N.G5, 0, N.B5, N.A5, N.G5, N.E5, N.D5, 0,
                // Bar 2 (Em)
                N.E5, N.G5, N.B5, 0, N.A5, 0, N.G5, 0,
                // Bar 3 (C)
                N.C6, 0, N.B5, N.A5, N.G5, 0, N.E5, N.G5,
                // Bar 4 (D)
                N.A5, 0, N.Fs5, 0, N.D5, 0, N.Fs5, N.A5,
                // Bar 5 (G)
                N.B5, 0, N.D6, N.B5, N.A5, N.G5, N.E5, 0,
                // Bar 6 (C -> G)
                N.C6, N.E6, N.D6, 0, N.B5, 0, N.G5, 0,
                // Bar 7 (Am -> D)
                N.A5, 0, N.C6, N.B5, N.A5, N.G5, N.Fs5, N.A5,
                // Bar 8 (G resolve)
                N.G5, 0, N.D5, N.G5, N.B5, 0, N.G5, 0
            ],
            bass: [
                N.G3, 0, N.D3, 0, N.G3, 0, N.B3, 0,
                N.E3, 0, N.B3, 0, N.E3, 0, N.G3, 0,
                N.C3, 0, N.G3, 0, N.C4, 0, N.G3, 0,
                N.D3, 0, N.A3, 0, N.D3, 0, N.Fs3, 0,
                N.G3, 0, N.D3, 0, N.G3, 0, N.B3, 0,
                N.C3, 0, N.G3, 0, N.G3, 0, N.D3, 0,
                N.A3, 0, N.E3, 0, N.D3, 0, N.A3, 0,
                N.G3, 0, N.D3, 0, N.G3, 0, 0, 0
            ],
            chords: {
                0: [N.G4, N.B4, N.D5],
                8: [N.E4, N.G4, N.B4],
                16: [N.C4, N.E4, N.G4],
                24: [N.D4, N.Fs4, N.A4],
                32: [N.G4, N.B4, N.D5],
                40: [N.C4, N.E4, N.G4],
                48: [N.A3, N.C4, N.E4],
                52: [N.D4, N.Fs4, N.A4],
                56: [N.G4, N.B4, N.D5]
            },
            melodyDur: 0.3,
            shaker: true
        },

        // 3. Whimsical magical music-box waltz (Sorceress Cosmobria's House stage)
        house: {
            stepMs: 258, // Gentle 3/4 fairy-tale sway (6 eighth-notes per bar × 8 bars = 48 steps)
            gain: 0.16,
            melody: [
                // Bar 1 (Am)
                N.E5, N.A5, N.C6, N.B5, N.A5, N.E5,
                // Bar 2 (Fmaj7)
                N.F5, N.A5, N.C6, N.E6, N.C6, 0,
                // Bar 3 (Dm7)
                N.D5, N.F5, N.A5, N.C6, N.B5, N.A5,
                // Bar 4 (E7 -> magical sparkle)
                N.Gs5, 0, N.B5, N.E6, N.B5, 0,
                // Bar 5 (Am)
                N.A5, N.C6, N.E6, N.D6, N.C6, N.A5,
                // Bar 6 (G6)
                N.G5, N.B5, N.D6, N.B5, N.G5, 0,
                // Bar 7 (F -> E)
                N.F5, N.A5, N.C6, N.B5, N.Gs5, N.E5,
                // Bar 8 (Am resolve)
                N.A5, 0, N.E5, N.A5, N.C6, 0
            ],
            bass: [
                N.A3, 0, N.E4, 0, N.E4, 0,
                N.F3, 0, N.C4, 0, N.C4, 0,
                N.D3, 0, N.A3, 0, N.A3, 0,
                N.E3, 0, N.B3, 0, N.B3, 0,
                N.A3, 0, N.E4, 0, N.E4, 0,
                N.G3, 0, N.D4, 0, N.D4, 0,
                N.F3, 0, N.C4, N.E3, 0, N.B3,
                N.A3, 0, N.E4, 0, 0, 0
            ],
            chords: {
                0: [N.A3, N.C4, N.E4],
                6: [N.F3, N.A3, N.C4],
                12: [N.D4, N.F4, N.A4],
                18: [N.E4, N.Gs4, N.B4],
                24: [N.A3, N.C4, N.E4],
                30: [N.G3, N.B3, N.D4],
                36: [N.F3, N.A3, N.C4],
                39: [N.E4, N.Gs4, N.B4],
                42: [N.A3, N.C4, N.E4]
            },
            melodyDur: 0.48,
            shaker: false
        },

        // 4. Warm, proud sunny victory lounge theme (Post-run results screen only)
        postrun: {
            stepMs: 274, // ~109 BPM
            gain: 0.16,
            melody: [
                // Bar 1 (F)
                N.C5, 0, N.F5, N.G5, N.A5, 0, N.C6, 0,
                // Bar 2 (Dm7)
                N.A5, 0, N.G5, N.F5, N.D5, 0, N.F5, 0,
                // Bar 3 (Bb)
                N.Bb5, 0, N.A5, N.G5, N.F5, 0, N.D5, N.F5,
                // Bar 4 (C7)
                N.G5, 0, N.A5, 0, N.C6, 0, 0, 0,
                // Bar 5 (F)
                N.F6, 0, N.E6, N.D6, N.C6, 0, N.A5, 0,
                // Bar 6 (Bb -> F)
                N.Bb5, 0, N.D6, N.C6, N.A5, 0, N.F5, 0,
                // Bar 7 (Gm7 -> C)
                N.G5, 0, N.A5, N.Bb5, N.C6, 0, N.G5, N.A5,
                // Bar 8 (F resolve)
                N.F5, 0, N.A5, 0, N.C6, 0, 0, 0
            ],
            bass: [
                N.F3, 0, 0, 0, N.C4, 0, N.A3, 0,
                N.D3, 0, 0, 0, N.A3, 0, N.F3, 0,
                N.Bb3, 0, 0, 0, N.F3, 0, N.D3, 0,
                N.C3, 0, 0, 0, N.G3, 0, N.E3, 0,
                N.F3, 0, 0, 0, N.C4, 0, N.A3, 0,
                N.Bb3, 0, 0, 0, N.F3, 0, N.A3, 0,
                N.G3, 0, 0, 0, N.C3, 0, N.G3, 0,
                N.F3, 0, 0, 0, N.C4, 0, 0, 0
            ],
            chords: {
                0: [N.F4, N.A4, N.C5],
                8: [N.D4, N.F4, N.A4],
                16: [N.Bb3, N.D4, N.F4],
                24: [N.C4, N.E4, N.G4],
                32: [N.F4, N.A4, N.C5],
                40: [N.Bb3, N.D4, N.F4],
                48: [N.G3, N.Bb3, N.D4],
                52: [N.C4, N.E4, N.G4],
                56: [N.F4, N.A4, N.C5]
            },
            melodyDur: 0.44,
            shaker: false
        }
    };

    function ensureNoiseBuffer() {
        if (!ctx || noiseBuffer) return noiseBuffer;
        const length = Math.floor(ctx.sampleRate * 0.6);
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
                musicGain.gain.value = musicEnabled ? (THEMES[currentTheme]?.gain || 0.16) : 0;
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

    function playClappingApplause(startOffset = 0.14) {
        if (!ctx || !sfxGain) return;
        // Layered warm hand-claps with organic timing & spectral variation
        const totalClaps = 28;
        const durationSpan = 1.35;
        for (let i = 0; i < totalClaps; i++) {
            const progress = i / (totalClaps - 1);
            const jitter = (Math.random() - 0.5) * 0.045;
            const t = Math.max(0, startOffset + progress * durationSpan + jitter);
            // Natural swell-in then gentle fade-out
            const envelope = progress < 0.2
                ? 0.45 + (progress / 0.2) * 0.55
                : Math.max(0.18, 1.0 - ((progress - 0.2) / 0.8) * 0.78);
            const freq = 950 + Math.random() * 950;
            const clapDur = 0.038 + Math.random() * 0.02;
            playFilteredNoise(sfxGain, t, clapDur, {
                filterType: 'bandpass',
                startFreq: freq,
                peakFreq: freq * 1.15,
                endFreq: freq * 0.78,
                q: 2.1 + Math.random() * 0.7,
                peak: 0.34 * envelope,
                attack: 0.003
            });
        }
    }

    function tickMusic() {
        if (!ctx || !musicEnabled || !appActive) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
            return;
        }
        if (ctx.state !== 'running') return;

        const theme = THEMES[currentTheme] || THEMES.menu;
        const len = theme.melody.length;
        const idx = musicStep % len;
        const melFreq = theme.melody[idx];
        const bassFreq = theme.bass[idx];
        const chord = theme.chords[idx];

        if (chord) {
            chord.forEach((f) => {
                playTone(musicGain, f, 0, 1.05, {
                    type: 'sine',
                    peak: 0.13,
                    attack: 0.045
                });
            });
        }
        if (melFreq) {
            playTone(musicGain, melFreq, 0, theme.melodyDur, {
                type: 'sine',
                peak: 0.48,
                attack: 0.012,
                shimmer: true
            });
        }
        if (bassFreq) {
            playTone(musicGain, bassFreq, 0, 0.55, {
                type: 'triangle',
                peak: 0.32,
                attack: 0.018
            });
        }
        if (theme.shaker && idx % 2 === 1) {
            // Very soft rhythmic brush/shaker tick for upbeat adventure groove
            playFilteredNoise(musicGain, 0, 0.035, {
                filterType: 'highpass',
                startFreq: 5200,
                peakFreq: 5600,
                endFreq: 4200,
                q: 0.8,
                peak: 0.075,
                attack: 0.004
            });
        }

        musicStep = (musicStep + 1) % len;
    }

    function startMusicLoop() {
        if (!musicEnabled || !appActive) return;
        const audio = ensureContext();
        if (!audio) return;

        const theme = THEMES[currentTheme] || THEMES.menu;
        if (!musicTimer) {
            musicTimer = window.setInterval(tickMusic, theme.stepMs);
        }

        if (audio.state === 'suspended') {
            audio.resume().then(() => {
                if (musicEnabled && appActive && audio.state === 'running') {
                    tickMusic();
                }
            }).catch(() => {});
        } else if (audio.state === 'running' && musicStep === 0) {
            tickMusic();
        }
    }

    function stopMusicLoop() {
        if (musicTimer) {
            window.clearInterval(musicTimer);
            musicTimer = null;
        }
    }

    function setTheme(themeName) {
        const next = THEMES[themeName] ? themeName : 'menu';
        if (next === currentTheme) return;

        currentTheme = next;
        musicStep = 0;

        if (musicGain && ctx && musicEnabled) {
            const target = THEMES[currentTheme].gain;
            const now = ctx.currentTime;
            musicGain.gain.cancelScheduledValues(now);
            musicGain.gain.setTargetAtTime(0.01, now, 0.03);
            musicGain.gain.setTargetAtTime(target, now + 0.08, 0.06);
        }

        if (musicTimer) {
            stopMusicLoop();
            if (musicEnabled && appActive) {
                startMusicLoop();
            }
        } else if (musicEnabled && appActive) {
            startMusicLoop();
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
            case 'bubble':
                // Mellow, soft little bubble BLUP for number keypad digits
                playTone(sfxGain, 270, 0, 0.068, {
                    type: 'sine',
                    peak: 0.25,
                    attack: 0.009,
                    endFreq: 465
                });
                playTone(sfxGain, 540, 0.01, 0.04, {
                    type: 'sine',
                    peak: 0.07,
                    attack: 0.008,
                    endFreq: 760
                });
                break;

            case 'tap':
                playTone(sfxGain, 540, 0, 0.045, { type: 'sine', peak: 0.22, attack: 0.005, endFreq: 620 });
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
                playTone(sfxGain, 350, 0, 0.068, { type: 'sine', peak: 0.25, attack: 0.006, endFreq: 230 });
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
                // Party-popper POP + joyful celebration fanfare + warm applause clapping!
                playFilteredNoise(sfxGain, 0, 0.06, {
                    filterType: 'bandpass',
                    startFreq: 1400,
                    peakFreq: 3400,
                    endFreq: 950,
                    q: 1.4,
                    peak: 0.68,
                    attack: 0.004
                });
                playTone(sfxGain, 240, 0, 0.065, { type: 'sine', peak: 0.48, attack: 0.003, endFreq: 780 });

                // Rising triumphant fanfare melody
                [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((freq, i) => {
                    playTone(sfxGain, freq, 0.05 + i * 0.068, 0.42, {
                        type: 'sine',
                        peak: 0.52,
                        attack: 0.008,
                        shimmer: true
                    });
                });
                // Warm sustained victory chord
                [N.C5, N.E5, N.G5, N.C6].forEach((freq) => {
                    playTone(sfxGain, freq, 0.42, 0.72, {
                        type: 'triangle',
                        peak: 0.22,
                        attack: 0.02
                    });
                });
                // Cheerful applause clapping!
                playClappingApplause(0.16);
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
        const target = THEMES[currentTheme]?.gain || 0.16;
        if (musicGain && ctx) {
            musicGain.gain.setTargetAtTime(musicEnabled ? target : 0, ctx.currentTime, 0.04);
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
        setTheme,
        getTheme: () => currentTheme,
        setSfxEnabled,
        setMusicEnabled,
        setAppActive,
        isSfxEnabled: () => sfxEnabled,
        isMusicEnabled: () => musicEnabled
    };
})();
