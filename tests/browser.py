"""Playwright smoke test for the game below a static hosting subpath."""
from argparse import ArgumentParser
from shutil import which
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

CHAPTERS = ("jungle", "creek", "falls", "temple", "ridge", "coral", "frost", "eclipse")


def run(browser, url, mobile):
    page = browser.new_page(
        is_mobile=mobile, has_touch=mobile,
        viewport={"width": 915, "height": 412} if mobile else {"width": 1280, "height": 720},
    )
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(45_000)
    page.goto(url)
    assert page.locator("a.island").count() == len(CHAPTERS)
    assert page.locator("#full").is_visible()

    if mobile:
        page.tap("#full")
        page.wait_for_function("!!document.fullscreenElement")
        page.tap("#ridge .name")
        frame = page.frame_locator("#runLevel")
        frame.locator("#loading").wait_for(state="hidden")
        frame.locator("#game").wait_for(state="visible")
        if frame.locator("#skip").is_visible():
            frame.locator("#skip").tap()
        frame.locator("#pause").tap()
        frame.locator("#primary").wait_for(state="visible")
        for width, height in [(412, 915), (915, 412)]:
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_function("""() => {
                const cv = document.querySelector('#runLevel').contentDocument.querySelector('#game')
                return cv.clientWidth === innerWidth && cv.clientHeight === innerHeight &&
                    Math.abs(cv.width / cv.height - innerWidth / innerHeight) < .03
            }""")
        frame.locator("#primary").tap()
        assert frame.locator("#full").get_attribute("aria-pressed") == "true"
        for control in ("pad", "roll", "jump"):
            assert frame.locator("#" + control).is_visible(), control
        frame.locator("nav a").tap()
        page.locator("#runLevel").wait_for(state="detached")
        assert page.evaluate("!!document.fullscreenElement")
        page.tap("#full")
        page.wait_for_function("!document.fullscreenElement")
        # A completed five-island save should take returning players to the new map.
        page.evaluate("""writeBook(Object.fromEntries(routes.slice(0,5).map(
            id => [id,{clear:true,all:true,perfect:true}])));refresh()""")
        assert page.locator("#total").inner_text() == "15 / 24"
        for width, height in [(412, 915), (915, 412)]:
            page.set_viewport_size({"width": width, "height": height})
            for chapter in CHAPTERS[5:]:
                page.tap(f"#{chapter} .name", trial=True)
        page.tap("#firstMap")
        assert page.locator("#ridge").is_visible()
    else:
        for chapter in (*CHAPTERS, "practice"):
            if chapter in CHAPTERS[5:]:
                page.click("#outerMap")
            link = "#practiceLink" if chapter == "practice" else f"#{chapter} .name"
            page.click(link)
            page.wait_for_url(urljoin(url, f"{chapter}.html"))
            page.locator("#loading").wait_for(state="hidden")
            if page.locator("#skip").is_visible():
                page.click("#skip")
            page.locator("#pause").wait_for(state="visible")
            assert page.locator("#game").is_visible()
            page.keyboard.press("p")
            page.locator("#primary").wait_for(state="visible")
            page.click("#primary")
            page.click("nav a")
            page.wait_for_url(url)
    assert not errors, errors
    page.close()
    print("Touch fullscreen and rotation passed." if mobile else "All chapters and practice passed.")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:3000/")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        try:
            for mobile in (True, False):
                run(browser, args.url.rstrip("/") + "/", mobile)
        finally:
            browser.close()
