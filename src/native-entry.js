import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const isNative = () => Capacitor.isNativePlatform();
const platform = () => Capacitor.getPlatform();

let initialized = false;
let hapticsEnabled = true;

async function configureSystemChrome() {
    if (!isNative()) return;
    try {
        await StatusBar.setStyle({ style: Style.Dark });
        if (platform() === 'android') {
            await StatusBar.setOverlaysWebView({ overlay: true });
            await StatusBar.setBackgroundColor({ color: '#1d3557' });
        }
    } catch {
        // Ignore on unsupported devices
    }
}

async function hideSplash() {
    if (!isNative()) return;
    try {
        await SplashScreen.hide({ fadeOutDuration: 250 });
    } catch {
        // Ignore if already hidden
    }
}

function triggerHaptic(type) {
    if (!isNative() || !hapticsEnabled) return;
    try {
        if (type === 'tick') {
            if (platform() === 'android' && window.AndroidMicroHaptics?.tick) {
                window.AndroidMicroHaptics.tick();
            } else if (platform() === 'ios') {
                Haptics.selectionStart()
                    .then(() => Haptics.selectionChanged())
                    .then(() => Haptics.selectionEnd())
                    .catch(() => {});
            } else {
                Haptics.vibrate({ duration: 5 }).catch(() => {});
            }
        } else if (type === 'tap') {
            if (platform() === 'android' && window.AndroidMicroHaptics?.tap) {
                window.AndroidMicroHaptics.tap();
            } else {
                Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
            }
        } else if (type === 'correct') {
            Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        } else if (type === 'wrong') {
            Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
        } else if (type === 'victory' || type === 'chest') {
            Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        }
    } catch {
        // Ignore haptic errors on devices without haptic engines
    }
}

window.CavesNative = {
    isNative,
    platform,
    init({ onBack, onVisibilityChange } = {}) {
        if (initialized) return;
        initialized = true;

        configureSystemChrome();

        if (isNative() && platform() === 'android' && typeof onBack === 'function') {
            App.addListener('backButton', () => {
                onBack();
            }).catch(() => {});
        }

        if (typeof onVisibilityChange === 'function') {
            if (isNative()) {
                App.addListener('appStateChange', ({ isActive }) => {
                    onVisibilityChange(Boolean(isActive));
                }).catch(() => {});
            }
            document.addEventListener('visibilitychange', () => {
                onVisibilityChange(!document.hidden);
            });
        }
    },
    hideSplash,
    async exitApp() {
        if (!isNative() || platform() !== 'android') return false;
        try {
            await App.exitApp();
            return true;
        } catch {
            return false;
        }
    },
    setHapticsEnabled(enabled) {
        hapticsEnabled = Boolean(enabled);
    },
    isHapticsEnabled: () => hapticsEnabled,
    haptic: triggerHaptic,
    storage: {
        async set(key, rawJsonString) {
            if (!isNative()) return;
            try {
                await Preferences.set({ key, value: rawJsonString });
            } catch {
                // Ignore native preference write errors
            }
        },
        async remove(key) {
            if (!isNative()) return;
            try {
                await Preferences.remove({ key });
            } catch {
                // Ignore
            }
        },
        /**
         * Restores any missing localStorage keys from native Preferences
         * (protects kids' progress if iOS evicts WKWebView storage).
         * Returns true if at least one key was restored.
         */
        async hydrateKeys(keys) {
            if (!isNative() || !Array.isArray(keys)) return false;
            let restored = false;
            for (const key of keys) {
                try {
                    const existing = window.localStorage.getItem(key);
                    if (existing !== null) {
                        Preferences.set({ key, value: existing }).catch(() => {});
                        continue;
                    }
                    const { value } = await Preferences.get({ key });
                    if (value !== null && value !== undefined) {
                        window.localStorage.setItem(key, value);
                        restored = true;
                    }
                } catch {
                    // Ignore per-key errors
                }
            }
            return restored;
        }
    }
};
