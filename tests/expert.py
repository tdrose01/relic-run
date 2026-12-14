"""Complete all eight Expert trials in an isolated mobile browser."""
from argparse import ArgumentParser
from pathlib import Path
from shutil import which
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

DRIVE = Path(__file__).with_suffix(".js").read_text()


def run(browser, url):
    page = browser.new_page(
        is_mobile=True, has_touch=True, viewport={"width": 915, "height": 412}
    )
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    # The JS driver supplies a fixed timestep to the gameplay loop.
    page.add_init_script("window.requestAnimationFrame = () => 0")
    page.goto(url)
    normal = page.evaluate("""() => {
        writeBook({jungle:{clear:true,all:true,perfect:true}, creek:{}})
        return localStorage.getItem(progressKey())
    }""")
    page.tap("#expertMode")
    assert page.locator("#total").inner_text() == "0 / 24"
    page.tap("#full")
    page.wait_for_function("!!document.fullscreenElement", polling=100)
    page.tap("#outerMap")
    page.tap("#eclipse .name")
    frame = page.frame_locator("#runLevel")
    frame.locator("#skip").tap()
    frame.locator("nav a").tap()
    page.locator("#runLevel").wait_for(state="detached")
    assert page.locator("#eclipse").is_visible()
    assert page.evaluate("!!document.fullscreenElement")
    page.tap("#full")
    page.wait_for_function("!document.fullscreenElement", polling=100)
    page.tap("#firstMap")
    page.tap("#jungle .name")
    for chapter in ("jungle", "creek", "falls", "temple", "ridge", "coral", "frost", "eclipse"):
        page.wait_for_url(urljoin(url, chapter + ".html?mode=expert"))
        page.wait_for_function("state !== 'loading'", polling=100)
        print(page.evaluate(DRIVE), flush=True)
        page.tap("#primary")
    page.wait_for_url(url + "?mode=expert#outer")
    assert page.locator("#total").inner_text() == "24 / 24"
    assert page.locator("#eclipse").is_visible()
    page.tap("#normalMode")
    assert page.locator("#total").inner_text() == "3 / 24"
    assert page.evaluate("localStorage.getItem(progressKey())") == normal
    assert not errors, errors
    page.close()
    print("Expert routes, hearts, medals, navigation and save isolation passed.")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:3000/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        try:
            run(browser, parser.parse_args().url.rstrip("/") + "/")
        finally:
            browser.close()
