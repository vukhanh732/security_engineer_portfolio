"""Check notebook entry points, Sydney desktop and responsive portfolio."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("CLUBHOUSE_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    errors = []
    for width, height in [(1440, 900), (390, 844), (320, 568)]:
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base, wait_until="networkidle")
        mobile = width < 768
        page.locator('.mobile-feature[href="#writing"]' if mobile else ".notebook-nav").click()
        page.locator(".incident-feature a").click()
        expect(page).to_have_url(base + "/blog-woolworths.html")
        expect(page.locator(".article ol li")).to_have_count(4)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator(".article-back").first.click()
        expect(page.locator(".blog-index-lead")).to_have_attribute("href", "blog-woolworths.html")
        page.goto(base, wait_until="networkidle")
        page.locator("#mobile-enter" if mobile else "[data-enter=sound]").click()
        page.wait_for_selector("#world-canvas[data-ready=true]", timeout=90000)
        if not mobile:
            point = page.evaluate("""() => {
              const c = document.querySelector('#world-canvas');
              for(let y=180; y<270; y+=10) for(let x=760; x<890; x+=10) {
                c.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y}));
                if(c.dataset.hover==='Open the notebook') return {x,y};
              }
            }""")
            assert point, "Pinboard is obscured"
            page.mouse.click(point["x"], point["y"])
            expect(page.locator("[data-window=writing]")).to_be_visible()
            page.keyboard.press("Escape")
        page.locator(".computer-shortcut").click(timeout=5000)
        expect(page.locator("#sydney-clock")).not_to_be_empty()
        for app in ["about", "contact", "writing", "experience"]:
            page.locator(f".desktop-icons [data-app={app}]").click()
            window = page.locator(f"[data-window={app}]")
            expect(window).to_be_visible()
            assert window.locator(".window-content").evaluate("el=>el.scrollWidth <= el.clientWidth")
            window.locator("[data-action=close]").click()
        page.close()
        print("Passed studio checks at", width, flush=True)
    assert not errors, errors
    browser.close()
