/**
 * Caves of Math — Procedural Web Audio Engine
 * Zero external audio files, zero licensing risk, 100% offline, identical across PWA, Android & iOS.
 * - 3 distinct scene music themes with smooth fade-out / fade-in transitions:
 *   1) menu (calm cozy crystal cave — Creator, Cave Map, Settings, Stats)
 *   2) adventure (heroic, wondrous D-Dorian RPG cave expedition — Journey phase)
 *   3) house (whimsical 3/4 magical music-box waltz — Sorceress Cosmobria's House)
 * - Contextual SFX: delicate tick for cancel/back/clear, mellow bubble BLUP for number keys,
 *   crisp confirm click for green action buttons, attack whoosh, hit chimes, and applause confetti.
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
    let transitionTimer = null;
    let musicStep = 0;

    const N = {
        Bb2: 116.54,
        C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
        C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
        C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
        C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98
    };

    const THEMES = {
        // 1. Calm cozy crystal-cave theme (Creator, Cave Map, Settings, Stats)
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
            melodyType: 'sine',
            arpeggio: null
        },

        // 2. Heroic, wondrous storybook quest theme (D Dorian / F major RPG expedition)
        // Steady curious stride (~108 BPM), rising heroic fifths & flowing harp pulse—adventurous without being frantic
        adventure: {
            stepMs: 278, // ~108 BPM
            gain: 0.16,
            melody: [
                // Bar 1 (Dm — heroic rising fifth D5 -> A5)
                N.D5, 0, N.A5, 0, N.G5, N.F5, N.E5, N.D5,
                // Bar 2 (C — open horizon)
                N.E5, 0, N.G5, 0, N.C5, 0, 0, 0,
                // Bar 3 (Bb — wonder & discovery)
                N.F5, 0, N.A5, 0, N.G5, N.F5, N.D5, N.F5,
                // Bar 4 (C -> A — anticipation)
                N.E5, 0, N.G5, N.A5, N.E5, 0, 0, 0,
                // Bar 5 (Dm -> F — soaring quest motif)
                N.A5, 0, N.D6, 0, N.C6, N.A5, N.G5, N.F5,
                // Bar 6 (Bb -> C — brave climb)
                N.G5, 0, N.A5, N.Bb5, N.A5, 0, N.G5, 0,
                // Bar 7 (Gm -> A — turning the corner)
                N.F5, 0, N.G5, N.F5, N.E5, 0, N.C5, N.E5,
                // Bar 8 (Dm — grounded resolve)
                N.D5, 0, 0, N.A4, N.D5, 0, 0, 0
            ],
            bass: [
                N.D3, 0, 0, N.A3, N.D3, 0, N.A3, 0,
                N.C3, 0, 0, N.G3, N.C3, 0, N.G3, 0,
                N.Bb2, 0, 0, N.F3, N.Bb2, 0, N.F3, 0,
                N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
                N.D3, 0, 0, N.A3, N.F3, 0, N.C4, 0,
                N.Bb2, 0, 0, N.F3, N.C3, 0, N.G3, 0,
                N.G3, 0, 0, N.D3, N.A3, 0, N.E3, 0,
                N.D3, 0, 0, N.A3, N.D3, 0, 0, 0
            ],
            // Gentle plucked harp/lute inner stride giving an adventurous forward motion
            arpeggio: [
                0, N.A4, 0, N.F4, 0, N.A4, 0, N.F4,
                0, N.G4, 0, N.E4, 0, N.G4, 0, N.E4,
                0, N.F4, 0, N.D4, 0, N.F4, 0, N.D4,
                0, N.G4, 0, N.E4, 0, N.E4, 0, N.A4,
                0, N.A4, 0, N.F4, 0, N.C5, 0, N.A4,
                0, N.F4, 0, N.D4, 0, N.G4, 0, N.E4,
                0, N.Bb4, 0, N.G4, 0, N.A4, 0, N.E4,
                0, N.A4, 0, N.F4, 0, N.A4, 0, 0
            ],
            chords: {
                0: [N.D4, N.F4, N.A4],
                8: [N.C4, N.E4, N.G4],
                16: [N.Bb3, N.D4, N.F4],
                24: [N.C4, N.E4, N.G4],
                28: [N.A3, N.E4, N.A4],
                32: [N.D4, N.F4, N.A4],
                36: [N.F4, N.A4, N.C5],
                40: [N.Bb3, N.D4, N.F4],
                44: [N.C4, N.E4, N.G4],
                48: [N.G3, N.Bb3, N.D4],
                52: [N.A3, N.E4, N.A4],
                56: [N.D4, N.F4, N.A4]
            },
            melodyDur: 0.48,
            melodyType: 'triangle'
        },

        // 3. Whimsical magical music-box waltz (Sorceress Cosmobria's House stage)
        house: {
            stepMs: 258, // Gentle 3/4 fairy-tale sway (6 eighth-notes per bar × 8 bars = 48 steps)
            gain: 0.16,
            melody: [
                N.E5, N.A5, N.C6, N.B5, N.A5, N.E5,
                N.F5, N.A5, N.C6, N.E6, N.C6, 0,
                N.D5, N.F5, N.A5, N.C6, N.B5, N.A5,
                N.Gs5, 0, N.B5, N.E6, N.B5, 0,
                N.A5, N.C6, N.E6, N.D6, N.C6, N.A5,
                N.G5, N.B5, N.D6, N.B5, N.G5, 0,
                N.F5, N.A5, N.C6, N.B5, N.Gs5, N.E5,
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
            melodyType: 'sine',
            arpeggio: null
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
            overEnv.gain.linearRampToValueAtTime(peak * 0.16, now + attack);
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
        const totalClaps = 28;
        const durationSpan = 1.35;
        for (let i = 0; i < totalClaps; i++) {
            const progress = i / (totalClaps - 1);
            const jitter = (Math.random() - 0.5) * 0.045;
            const t = Math.max(0, startOffset + progress * durationSpan + jitter);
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
        const arpFreq = theme.arpeggio ? theme.arpeggio[idx] : 0;
        const chord = theme.chords[idx];

        if (chord) {
            chord.forEach((f) => {
                playTone(musicGain, f, 0, 1.15, {
                    type: 'sine',
                    peak: 0.13,
                    attack: 0.055
                });
            });
        }
        if (arpFreq) {
            playTone(musicGain, arpFreq, 0, 0.28, {
                type: 'sine',
                peak: 0.18,
                attack: 0.008
            });
        }
        if (melFreq) {
            playTone(musicGain, melFreq, 0, theme.melodyDur, {
                type: theme.melodyType || 'sine',
                peak: theme.melodyType === 'triangle' ? 0.38 : 0.48,
                attack: 0.015,
                shimmer: true
            });
        }
        if (bassFreq) {
            playTone(musicGain, bassFreq, 0, 0.58, {
                type: 'triangle',
                peak: 0.32,
                attack: 0.02
            });
        }

        musicStep = (musicStep + 1) % len;
    }

    function startMusicLoop({ fadeInSec = 0 } = {}) {
        if (!musicEnabled || !appActive) return;
        const audio = ensureContext();
        if (!audio) return;

        const theme = THEMES[currentTheme] || THEMES.menu;
        if (fadeInSec > 0 && musicGain) {
            const now = audio.currentTime;
            musicGain.gain.cancelScheduledValues(now);
            musicGain.gain.setValueAtTime(0.0001, now);
            musicGain.gain.linearRampToValueAtTime(theme.gain, now + fadeInSec);
        }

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
        if (next === currentTheme && !transitionTimer) return;

        if (transitionTimer) {
            window.clearTimeout(transitionTimer);
            transitionTimer = null;
        }

        // If music isn't active yet, just switch target silently
        if (!musicEnabled || !appActive || !ctx || ctx.state !== 'running' || !musicTimer) {
            currentTheme = next;
            musicStep = 0;
            if (musicEnabled && appActive) {
                startMusicLoop({ fadeInSec: 0.45 });
            }
            return;
        }

        // Smooth cinema-style transition: stop new notes, fade old ringing tail out over 380ms,
        // pause briefly for breath, then gently swell the new theme in over 550ms!
        stopMusicLoop();
        const now = ctx.currentTime;
        const currentGain = Math.max(0.0001, musicGain.gain.value);
        musicGain.gain.cancelScheduledValues(now);
        musicGain.gain.setValueAtTime(currentGain, now);
        musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.38);

        transitionTimer = window.setTimeout(() => {
            transitionTimer = null;
            currentTheme = next;
            musicStep = 0;
            if (musicEnabled && appActive) {
                startMusicLoop({ fadeInSec: 0.55 });
            }
        }, 430);
    }

    function unlockAndSyncAudio() {
        const audio = ensureContext();
        if (!audio) return;
        if (audio.state === 'suspended' && appActive) {
            audio.resume().then(() => {
                if (musicEnabled && appActive && !transitionTimer) startMusicLoop();
            }).catch(() => {});
        } else if (musicEnabled && appActive && !musicTimer && !transitionTimer) {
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
            case 'tick':
                // Ultra-light, delicate micro-tick for cancel, back, clear, and dismiss buttons
                playFilteredNoise(sfxGain, 0, 0.018, {
                    filterType: 'bandpass',
                    startFreq: 1800,
                    peakFreq: 2100,
                    endFreq: 1400,
                    q: 2.0,
                    peak: 0.16,
                    attack: 0.002
                });
                playTone(sfxGain, 980, 0, 0.022, { type: 'sine', peak: 0.12, attack: 0.002, endFreq: 860 });
                break;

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
                playTone(sfxGain, 580, 0, 0.036, { type: 'sine', peak: 0.18, attack: 0.004, endFreq: 650 });
                break;

            case 'confirm':
                // Crisp, pleasant small click for green primary confirm / attack buttons
                playTone(sfxGain, 840, 0, 0.052, { type: 'triangle', peak: 0.34, attack: 0.003, endFreq: 1180 });
                playFilteredNoise(sfxGain, 0, 0.024, {
                    filterType: 'highpass',
                    startFreq: 2400,
                    peakFreq: 2400,
                    endFreq: 1800,
                    q: 1.0,
                    peak: 0.16,
                    attack: 0.002
                });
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
                // Party-popper POP + joyful celebration fanfare + warm applause clapping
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

                [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((freq, i) => {
                    playTone(sfxGain, freq, 0.05 + i * 0.068, 0.42, {
                        type: 'sine',
                        peak: 0.52,
                        attack: 0.008,
                        shimmer: true
                    });
                });
                [N.C5, N.E5, N.G5, N.C6].forEach((freq) => {
                    playTone(sfxGain, freq, 0.42, 0.72, {
                        type: 'triangle',
                        peak: 0.22,
                        attack: 0.02
                    });
                });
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
        if (transitionTimer) {
            window.clearTimeout(transitionTimer);
            transitionTimer = null;
        }
        if (musicGain && ctx) {
            const now = ctx.currentTime;
            musicGain.gain.cancelScheduledValues(now);
            musicGain.gain.setTargetAtTime(musicEnabled ? target : 0, now, 0.05);
        }
        if (musicEnabled && appActive) {
            startMusicLoop({ fadeInSec: 0.3 });
        } else {
            stopMusicLoop();
        }
    }

    function setAppActive(active) {
        appActive = Boolean(active);
        if (!ctx) return;
        if (!appActive) {
            if (transitionTimer) {
                window.clearTimeout(transitionTimer);
                transitionTimer = null;
            }
            stopMusicLoop();
            if (ctx.state === 'running') {
                ctx.suspend().catch(() => {});
            }
        } else {
            if (ctx.state === 'suspended' && (musicEnabled || sfxEnabled)) {
                ctx.resume().then(() => {
                    if (musicEnabled) startMusicLoop({ fadeInSec: 0.3 });
                }).catch(() => {});
            } else if (musicEnabled) {
                startMusicLoop({ fadeInSec: 0.3 });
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
