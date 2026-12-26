/**
 * Browser fallback for CavesNative (used on GitHub Pages / web PWA).
 * In native Capacitor builds, scripts/build-web.mjs replaces www/native-bridge.js
 * with the bundled src/native-entry.js containing real Capacitor 8 plugins.
 */
(function initWebNativeBridge() {
    if (window.CavesNative) return;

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
        haptic: () => {},
        storage: {
            set: async () => {},
            remove: async () => {},
            hydrateKeys: async () => false
        }
    };
})();
