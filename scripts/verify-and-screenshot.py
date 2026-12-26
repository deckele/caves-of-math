#!/usr/bin/env python3
"""
End-to-end Playwright verification & Universal screenshot generator for Caves of Math.
Verifies zero console/page errors, audio & settings toggles, gameplay flow,
safe-area & tablet portrait/landscape layouts, and privacy/support pages.
"""
import functools
import http.server
import os
import socketserver
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "store-screenshots"
OUT_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def run_qa():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # --- 1. Full Functional + Phone Layout QA (iPhone 16 Pro Max portrait) ---
            ctx = browser.new_context(
                viewport={"width": 430, "height": 932},
                device_scale_factor=2,
                has_touch=True,
                is_mobile=True,
                locale="en-US",
            )
            page = ctx.new_page()
            page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))
            page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)

            page.goto(f"{base_url}/index.html", wait_until="networkidle")

            # Verify CavesAudio & CavesNative loaded and wrap with spies to assert contextual SFX & haptics
            apis = page.evaluate("""() => {
                window.__sfxLog = [];
                window.__hapticLog = [];
                const origPlay = window.CavesAudio.play;
                window.CavesAudio.play = (name, opts) => {
                    window.__sfxLog.push(name);
                    return origPlay(name, opts);
                };
                const origHaptic = window.CavesNative.haptic;
                window.CavesNative.haptic = (type) => {
                    if (window.CavesNative.isHapticsEnabled()) window.__hapticLog.push(type);
                    return origHaptic(type);
                };
                return {
                    audio: typeof window.CavesAudio?.play,
                    startMusic: typeof window.CavesAudio?.startMusic,
                    native: typeof window.CavesNative?.init,
                    hapticsEnabled: window.CavesNative?.isHapticsEnabled?.()
                };
            }""")
            assert apis["audio"] == "function" and apis["startMusic"] == "function", f"Missing CavesAudio: {apis}"
            assert apis["native"] == "function" and apis["hapticsEnabled"] is True, f"Missing CavesNative: {apis}"

            # Check Character Creator screen + universal haptics + green confirm click
            assert page.locator("#screen-creator.active").is_visible()
            page.fill("#hero-name", "Maya")
            page.click("#btn-gender-female")
            page.select_option("#adventurer-class", "mage")
            page.select_option("#accessory", "wizard-hat")
            page.screenshot(path=str(OUT_DIR / "iphone_01_creator_en.png"))

            # Enter Cave Map (green confirm button)
            page.click("#btn-start-adventure")
            page.wait_for_selector("#screen-caves.active")
            logs = page.evaluate("() => ({ sfx: window.__sfxLog.slice(), haptics: window.__hapticLog.slice() })")
            assert "confirm" in logs["sfx"], f"Expected confirm click on green Start button: {logs}"
            assert logs["haptics"].count("tap") >= 2, f"Expected universal button haptics on gender + start: {logs}"

            overflow = page.evaluate("() => document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not overflow, "Horizontal overflow on iPhone Cave Map"
            page.screenshot(path=str(OUT_DIR / "iphone_02_caves_en.png"))

            # Open Settings, verify SFX, Music & Haptics toggles & Hebrew switch
            page.click("#btn-open-settings")
            page.wait_for_selector("#screen-settings.active")
            assert page.locator("#setting-sfx").is_checked()
            assert page.locator("#setting-music").is_checked()
            assert page.locator("#setting-haptics").is_checked()
            page.screenshot(path=str(OUT_DIR / "iphone_03_settings_en.png"))

            # Toggle SFX and Haptics off & back on, verify persisted & respected
            page.locator("#setting-sfx").uncheck(force=True)
            page.locator("#setting-haptics").uncheck(force=True)
            saved = page.evaluate("() => ({ storage: JSON.parse(localStorage.getItem('mathQuest.settings.v1')), hapticsOn: window.CavesNative.isHapticsEnabled() })")
            assert saved["storage"]["sfxEnabled"] is False, f"SFX setting not persisted: {saved}"
            assert saved["storage"]["hapticsEnabled"] is False and saved["hapticsOn"] is False, f"Haptics setting not persisted: {saved}"
            page.locator("#setting-sfx").check(force=True)
            page.locator("#setting-haptics").check(force=True)

            # Switch to Hebrew and verify translated audio & haptics labels
            page.click("#btn-lang-he")
            sfx_label = page.locator('[data-i18n="settings_sfx"]').inner_text()
            music_label = page.locator('[data-i18n="settings_music"]').inner_text()
            haptics_label = page.locator('[data-i18n="settings_haptics"]').inner_text()
            assert "צלילי" in sfx_label and "מוזיקת" in music_label and "רטט" in haptics_label, f"Bad HE labels: {sfx_label}, {music_label}, {haptics_label}"
            page.screenshot(path=str(OUT_DIR / "iphone_03_settings_he.png"))

            # Back to English & caves, verify Stats opened from menu keeps 'menu' theme!
            page.click("#btn-lang-en")
            page.click("#btn-back-from-settings")
            page.wait_for_selector("#screen-caves.active")
            assert page.evaluate("() => window.CavesAudio.getTheme()") == "menu"
            page.click("#btn-open-stats")
            page.wait_for_selector("#screen-status.active")
            assert page.evaluate("() => window.CavesAudio.getTheme()") == "menu", "Stats from menu must stay on calm menu theme!"
            page.click("#btn-back-caves")
            page.wait_for_selector("#screen-caves.active")

            # Launch Cave x2 -> verify smooth transition to 'adventure' theme
            page.locator(".cave-card").nth(1).click()
            page.wait_for_selector("#screen-game.active")
            page.wait_for_timeout(500)
            assert page.evaluate("() => window.CavesAudio.getTheme()") == "adventure", "Expected adventurous theme during run!"

            # Verify Clear plays delicate 'tick' (not old heavy TOCK)
            page.evaluate("() => { window.__sfxLog = []; window.__hapticLog = []; }")
            page.locator('#keypad .key[data-val="clear"]').click()
            clear_sfx = page.evaluate("() => window.__sfxLog.slice()")
            assert "tick" in clear_sfx, f"Expected delicate tick on Clear button: {clear_sfx}"

            # Read current question and solve it using the keypad
            page.evaluate("() => { window.__sfxLog = []; window.__hapticLog = []; }")
            q_text = page.locator("#question-box").inner_text()
            parts = q_text.replace("=", "").replace("?", "").strip().split("×")
            ans = str(int(parts[0].strip()) * int(parts[1].strip()))
            for digit in ans:
                page.locator(f'#keypad .key[data-val="{digit}"]').click()
            page.screenshot(path=str(OUT_DIR / "iphone_04_game_en.png"))
            page.locator('#keypad .key[data-val="submit"]').click()
            page.wait_for_timeout(700)
            streak_text = page.locator("#hud-streak").inner_text()
            assert "1" in streak_text, f"Expected streak 1 after correct answer, got: {streak_text}"
            combat_logs = page.evaluate("() => ({ sfx: window.__sfxLog.slice(), haptics: window.__hapticLog.slice() })")
            assert "bubble" in combat_logs["sfx"], f"Expected mellow bubble SFX on number digits: {combat_logs}"
            assert "tick" in combat_logs["haptics"], f"Expected micro-tick haptic on number digits: {combat_logs}"
            assert "confirm" in combat_logs["sfx"], f"Expected confirm click on Attack button: {combat_logs}"
            assert "whoosh" in combat_logs["sfx"], f"Expected attack whoosh SFX: {combat_logs}"
            assert "correct" in combat_logs["sfx"], f"Expected correct impact chime SFX: {combat_logs}"

            # Test HUD mute button (toggles both music & SFX without affecting haptics)
            page.click("#btn-toggle-mute")
            muted_state = page.evaluate("""() => ({
                sfx: window.CavesAudio.isSfxEnabled(),
                music: window.CavesAudio.isMusicEnabled(),
                haptics: window.CavesNative.isHapticsEnabled(),
                btnMuted: document.getElementById('btn-toggle-mute').classList.contains('muted'),
                sfxToggle: document.getElementById('setting-sfx').checked,
                musicToggle: document.getElementById('setting-music').checked
            })""")
            assert muted_state == {
                "sfx": False, "music": False, "haptics": True,
                "btnMuted": True, "sfxToggle": False, "musicToggle": False
            }, f"Unexpected muted state: {muted_state}"
            page.click("#btn-toggle-mute")
            unmuted_state = page.evaluate("""() => ({
                sfx: window.CavesAudio.isSfxEnabled(),
                music: window.CavesAudio.isMusicEnabled(),
                haptics: window.CavesNative.isHapticsEnabled(),
                btnMuted: document.getElementById('btn-toggle-mute').classList.contains('muted')
            })""")
            assert unmuted_state == {
                "sfx": True, "music": True, "haptics": True, "btnMuted": False
            }, f"Unexpected unmuted state: {unmuted_state}"

            # Test Tip modal
            page.click("#btn-open-tip")
            page.wait_for_selector("#modal-tip.active")
            page.click("#btn-tip-close")

            # Abort run -> verify post-run Stats smoothly transitions back to calm 'menu' theme and abort/back buttons play 'tick'
            page.evaluate("() => { window.__sfxLog = []; }")
            page.click("#btn-abort-run")
            page.wait_for_selector("#modal-abort.active")
            page.click("#btn-abort-confirm")
            page.wait_for_selector("#screen-status.active")
            page.wait_for_timeout(500)
            assert page.evaluate("() => window.CavesAudio.getTheme()") == "menu", "Expected calm menu theme on post-run Stats!"
            page.click("#btn-back-caves")
            page.wait_for_selector("#screen-caves.active")
            nav_sfx = page.evaluate("() => window.__sfxLog.slice()")
            assert nav_sfx.count("tick") >= 3, f"Expected delicate tick on abort/confirm/back buttons: {nav_sfx}"
            assert page.evaluate("() => window.CavesAudio.getTheme()") == "menu", "Expected menu theme when returning to caves!"

            # Verify privacy.html and support.html
            page.goto(f"{base_url}/privacy.html", wait_until="networkidle")
            assert "does not collect" in page.content()
            page.click("#btn-he")
            assert page.locator("#sec-he").is_visible()

            page.goto(f"{base_url}/support.html", wait_until="networkidle")
            assert "Frequently Asked Questions" in page.content()
            assert "DeckelWork" not in page.content(), "Work email leaked into support.html!"

            ctx.close()

            # --- 2. Universal iPad Pro 13" Portrait ---
            ipad_p = browser.new_context(
                viewport={"width": 1024, "height": 1366},
                device_scale_factor=2,
                has_touch=True,
                locale="en-US",
            )
            p_page = ipad_p.new_page()
            p_page.on("pageerror", lambda exc: errors.append(f"ipad_p pageerror: {exc}"))
            p_page.goto(f"{base_url}/index.html", wait_until="networkidle")
            p_page.evaluate("() => document.documentElement.classList.add('is-native')")
            p_page.fill("#hero-name", "Noam")
            p_page.click("#btn-start-adventure")
            p_page.wait_for_selector("#screen-caves.active")
            p_page.screenshot(path=str(OUT_DIR / "ipad_portrait_caves_en.png"))
            p_page.locator(".cave-card").nth(2).click()
            p_page.wait_for_selector("#screen-game.active")
            p_page.screenshot(path=str(OUT_DIR / "ipad_portrait_game_en.png"))
            ipad_p.close()

            # --- 3. Universal iPad Pro 13" Landscape (Two-Column Battle Grid!) ---
            ipad_l = browser.new_context(
                viewport={"width": 1366, "height": 1024},
                device_scale_factor=2,
                has_touch=True,
                locale="he-IL",
            )
            l_page = ipad_l.new_page()
            l_page.on("pageerror", lambda exc: errors.append(f"ipad_l pageerror: {exc}"))
            l_page.goto(f"{base_url}/index.html", wait_until="networkidle")
            l_page.evaluate("() => document.documentElement.classList.add('is-native')")
            l_page.fill("#hero-name", "נועם")
            l_page.click("#btn-start-adventure")
            l_page.wait_for_selector("#screen-caves.active")
            l_page.screenshot(path=str(OUT_DIR / "ipad_landscape_caves_he.png"))
            l_page.locator(".cave-card").nth(3).click()
            l_page.wait_for_selector("#screen-game.active")
            # Confirm two-column side-by-side layout in landscape
            boxes = l_page.evaluate("""() => ({
                world: document.getElementById('world-view').getBoundingClientRect(),
                math: document.getElementById('math-panel').getBoundingClientRect()
            })""")
            assert boxes["math"]["left"] >= boxes["world"]["right"] - 2, f"Expected side-by-side tablet landscape layout: {boxes}"
            l_page.screenshot(path=str(OUT_DIR / "ipad_landscape_game_he.png"))
            ipad_l.close()

            browser.close()
    finally:
        httpd.shutdown()

    assert not errors, f"Console/Page errors found:\n" + "\n".join(errors)
    print("ALL PLAYWRIGHT FUNCTIONAL & UNIVERSAL LAYOUT CHECKS PASSED!")
    for f in sorted(OUT_DIR.glob("*.png")):
        print(f"  screenshot: {f.name}")


if __name__ == "__main__":
    run_qa()
