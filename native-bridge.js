/**
 * Browser fallback for CavesNative (used on GitHub Pages / web PWA).
 * In native Capacitor builds, scripts/build-web.mjs replaces www/native-bridge.js
 * with the bundled src/native-entry.js containing real Capacitor 8 plugins.
 */
(function initWebNativeBridge() {
    if (window.CavesNative) return;

    let hapticsEnabled = true;

    function triggerWebVibrate(type) {
        if (!hapticsEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
        try {
            if (type === 'tick') {
                navigator.vibrate(4);
            } else if (type === 'tap') {
                navigator.vibrate(8);
            } else if (type === 'correct') {
                navigator.vibrate(16);
            } else if (type === 'wrong') {
                navigator.vibrate([18, 35, 18]);
            } else if (type === 'victory' || type === 'chest') {
                navigator.vibrate([20, 40, 32]);
            }
        } catch {
            // Ignore vibration errors on unsupported browsers
        }
    }

    window.CavesNative = {
        isNative: () => false,
        platform: () => 'web',
        init: ({ onVisibilityChange } = {}) => {
            if (typeof onVisibilityChange === 'function') {
                document.addEventListener('visibilitychange', () => {
                    onVisibilityChange(!document.hidden);
                });
            }
        },
        hideSplash: async () => {},
        exitApp: async () => false,
        setHapticsEnabled: (enabled) => {
            hapticsEnabled = Boolean(enabled);
        },
        isHapticsEnabled: () => hapticsEnabled,
        haptic: triggerWebVibrate,
        storage: {
            set: async () => {},
            remove: async () => {},
            hydrateKeys: async () => false
        }
    };
})();
