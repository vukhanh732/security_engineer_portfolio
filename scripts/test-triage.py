"""Play the alert challenge by keyboard, and read it without JavaScript."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("CLUBHOUSE_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width in (320, 1280):
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "/triage.html")
        # The second answer is deliberately wrong, so the score must be 2 of 3.
        for index, choice in enumerate(("urgent", "failed", "failed")):
            case = page.locator(".case[data-answer]").nth(index)
            expect(page.locator(".case:visible")).to_have_count(1)
            expect(case.locator(".reasoning")).to_be_hidden()
            case.locator(f"button[value={choice}]").focus()
            page.keyboard.press("Enter")
            result = case.locator(".result")
            expect(result).to_be_focused()
            expect(result).to_contain_text("I read this one differently." if index == 1 else "We agree.")
            expect(case.locator(".choices button:disabled")).to_have_count(3)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            case.locator(".next-case").focus()
            page.keyboard.press("Enter")
        expect(page.locator(".score")).to_have_text("We agreed on 2 of 3 cases.")
        assert not errors, errors
        page.close()
    page = browser.new_context(java_script_enabled=False).new_page()
    page.goto(base + "/triage.html")
    expect(page.locator(".reasoning:visible")).to_have_count(3)
    expect(page.locator(".triage button:visible")).to_have_count(0)
    browser.close()
print("Passed: keyboard play, scoring, phone width and no-JavaScript reading.")
