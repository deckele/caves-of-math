/**
 * Caves of Math — Procedural Web Audio Engine
 * Zero external audio files, zero licensing dependencies, 100% offline.
 * Provides warm crystal-cave SFX and a gentle, non-fatiguing ambient music loop.
 */
(function initCavesAudio() {
    if (window.CavesAudio) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;

    let ctx = null;
    let masterGain = null;
    let sfxGain = null;
    let musicGain = null;

    let sfxEnabled = true;
    let musicEnabled = true;
    let appActive = !document.hidden;
    let unlocked = false;

    // Gentle crystal-cave melody sequencer (96 BPM, 8th-note grid = 312.5ms)
    const STEP_MS = 312.5;
    let musicTimer = null;
    let musicStep = 0;

    // Frequencies (Hz) — bright, cozy C major / pentatonic palette
    const N = {
        C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00,
        C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
        C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
        C6: 1046.50, D6: 1174.66, E6: 1318.51
    };

    // 64-step (8-bar) cozy crystal-cave marimba/celesta loop
    const MELODY = [
        // Bar 1 (C)
        N.E5, 0, N.G5, 0, N.C6, 0, N.G5, N.E5,
        // Bar 2 (Am7)
        N.D5, 0, N.E5, 0, N.A4, 0, 0, 0,
        // Bar 3 (Fmaj7)
        N.C5, 0, N.E5, 0, N.A5, 0, N.G5, N.E5,
        // Bar 4 (G6)
        N.D5, 0, 0, N.E5, N.D5, 0, 0, 0,
        // Bar 5 (C)
        N.G5, 0, N.A5, 0, N.C6, 0, N.G5, 0,
        // Bar 6 (Em7)
        N.E5, 0, N.G5, 0, N.B4, 0, N.D5, 0,
        // Bar 7 (F -> G)
        N.C5, 0, N.D5, N.E5, N.G5, 0, N.E5, 0,
        // Bar 8 (C resolve)
        N.C5, 0, 0, 0, 0, 0, 0, 0
    ];

    const BASS = [
        // Bar 1
        N.C3, 0, 0, 0, N.G3, 0, 0, 0,
        // Bar 2
        N.A3, 0, 0, 0, N.E3, 0, 0, 0,
        // Bar 3
        N.F3, 0, 0, 0, N.C4, 0, 0, 0,
        // Bar 4
        N.G3, 0, 0, 0, N.D3, 0, 0, 0,
        // Bar 5
        N.C3, 0, 0, 0, N.G3, 0, 0, 0,
        // Bar 6
        N.E3, 0, 0, 0, N.G3, 0, 0, 0,
        // Bar 7
        N.F3, 0, 0, 0, N.G3, 0, 0, 0,
        // Bar 8
        N.C3, 0, 0, 0, N.G3, 0, 0, 0
    ];

    function ensureContext() {
        if (!AudioCtx) return null;
        if (!ctx) {
            try {
                ctx = new AudioCtx();
                masterGain = ctx.createGain();
                masterGain.gain.value = 1.0;
                masterGain.connect(ctx.destination);

                sfxGain = ctx.createGain();
                sfxGain.gain.value = sfxEnabled ? 0.26 : 0;
                sfxGain.connect(masterGain);

                musicGain = ctx.createGain();
                musicGain.gain.value = musicEnabled ? 0.11 : 0;
                musicGain.connect(masterGain);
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
        osc.stop(now + duration + 0.02);

        if (shimmer) {
            const overtone = ctx.createOscillator();
            const overEnv = ctx.createGain();
            overtone.type = 'triangle';
            overtone.frequency.setValueAtTime(freq * 2, now);
            overEnv.gain.setValueAtTime(0.0001, now);
            overEnv.gain.linearRampToValueAtTime(peak * 0.22, now + attack);
            overEnv.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);
            overtone.connect(overEnv);
            overEnv.connect(dest);
            overtone.start(now);
            overtone.stop(now + duration * 0.7 + 0.02);
        }
    }

    function tickMusic() {
        if (!ctx || !musicEnabled || !appActive || ctx.state !== 'running') return;
        const idx = musicStep % MELODY.length;
        const melFreq = MELODY[idx];
        const bassFreq = BASS[idx];

        if (melFreq) {
            playTone(musicGain, melFreq, 0, 0.42, {
                type: 'sine',
                peak: 0.45,
                attack: 0.015,
                shimmer: true
            });
        }
        if (bassFreq) {
            playTone(musicGain, bassFreq, 0, 0.78, {
                type: 'triangle',
                peak: 0.32,
                attack: 0.03
            });
        }
        musicStep = (musicStep + 1) % MELODY.length;
    }

    function startMusicLoop() {
        if (musicTimer || !musicEnabled || !appActive || !unlocked) return;
        const audio = ensureContext();
        if (!audio) return;
        if (audio.state === 'suspended') {
            audio.resume().catch(() => {});
        }
        musicTimer = window.setInterval(tickMusic, STEP_MS);
    }

    function stopMusicLoop() {
        if (musicTimer) {
            window.clearInterval(musicTimer);
            musicTimer = null;
        }
    }

    function unlockAudio() {
        unlocked = true;
        const audio = ensureContext();
        if (!audio) return;
        if (audio.state === 'suspended' && appActive) {
            audio.resume().then(() => {
                if (musicEnabled && appActive) startMusicLoop();
            }).catch(() => {});
        } else if (musicEnabled && appActive) {
            startMusicLoop();
        }
    }

    // Unlock audio cleanly on first user interaction (required on iOS Safari/WKWebView)
    ['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
        window.addEventListener(evt, unlockAudio, { passive: true, once: true });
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
                playTone(sfxGain, 660, 0, 0.055, { type: 'sine', peak: 0.28, attack: 0.005 });
                break;

            case 'clear':
                playTone(sfxGain, 360, 0, 0.075, { type: 'triangle', peak: 0.26, attack: 0.005, endFreq: 260 });
                break;

            case 'correct': {
                // Subtle ascending pitch boost as streak climbs (capped at +5 semitones)
                const streak = Math.min(5, Math.max(0, Number(opts.streak) || 0));
                const mult = Math.pow(2, streak / 12);
                playTone(sfxGain, N.C5 * mult, 0, 0.16, { type: 'sine', peak: 0.55, shimmer: true });
                playTone(sfxGain, N.E5 * mult, 0.065, 0.18, { type: 'sine', peak: 0.55, shimmer: true });
                playTone(sfxGain, N.G5 * mult, 0.13, 0.28, { type: 'sine', peak: 0.62, shimmer: true });
                break;
            }

            case 'wrong':
                // Soft, encouraging wooden thud (never harsh)
                playTone(sfxGain, 260, 0, 0.14, { type: 'triangle', peak: 0.45, endFreq: 205 });
                playTone(sfxGain, 195, 0.11, 0.18, { type: 'triangle', peak: 0.38, endFreq: 165 });
                break;

            case 'remind':
                playTone(sfxGain, N.E5, 0, 0.18, { type: 'sine', peak: 0.35, shimmer: true });
                playTone(sfxGain, N.B5, 0.08, 0.26, { type: 'sine', peak: 0.35, shimmer: true });
                break;

            case 'monsterDefeat':
                [N.C5, N.E5, N.G5, N.C6].forEach((freq, i) => {
                    playTone(sfxGain, freq, i * 0.075, 0.32, { type: 'sine', peak: 0.6, shimmer: true });
                });
                break;

            case 'caveComplete':
                [N.C5, N.E5, N.G5, N.A5, N.C6, N.E6].forEach((freq, i) => {
                    playTone(sfxGain, freq, i * 0.085, 0.42, { type: 'sine', peak: 0.62, shimmer: true });
                });
                break;

            case 'chestOpen':
                [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6].forEach((freq, i) => {
                    playTone(sfxGain, freq, i * 0.06, 0.45, { type: 'sine', peak: 0.55, shimmer: true });
                });
                break;

            default:
                break;
        }
    }

    function setSfxEnabled(enabled) {
        sfxEnabled = Boolean(enabled);
        if (sfxGain && ctx) {
            sfxGain.gain.setTargetAtTime(sfxEnabled ? 0.26 : 0, ctx.currentTime, 0.02);
        }
    }

    function setMusicEnabled(enabled) {
        musicEnabled = Boolean(enabled);
        if (musicGain && ctx) {
            musicGain.gain.setTargetAtTime(musicEnabled ? 0.11 : 0, ctx.currentTime, 0.04);
        }
        if (musicEnabled && appActive && unlocked) {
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
                    if (musicEnabled && unlocked) startMusicLoop();
                }).catch(() => {});
            } else if (musicEnabled && unlocked) {
                startMusicLoop();
            }
        }
    }

    window.CavesAudio = {
        play,
        unlock: unlockAudio,
        setSfxEnabled,
        setMusicEnabled,
        setAppActive,
        isSfxEnabled: () => sfxEnabled,
        isMusicEnabled: () => musicEnabled
    };
})();
