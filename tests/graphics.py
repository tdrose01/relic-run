"""Check the three graphics settings, link propagation and adaptive resolution."""
from argparse import ArgumentParser
from shutil import which
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright


def check(browser, site):
    page = browser.new_page(viewport={"width": 860, "height": 412}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.set_default_timeout(45_000)
    page.goto(site + "?v=graphics-test&quality=cinematic")
    for item in page.locator("a.island").all():
        params = parse_qs(urlsplit(item.get_attribute("href")).query)
        assert params == {"v": ["graphics-test"], "quality": ["cinematic"]}, params
    page.tap("#full")
    page.wait_for_function("!!document.fullscreenElement", polling=100)
    page.tap("#creek .name")
    frame = page.locator("#runLevel").element_handle().content_frame()
    frame.wait_for_function("state !== 'loading'", polling=100)
    frame.tap("#skip")
    frame.evaluate("frame(last+17)")
    frame.tap("#pause")
    assert frame.input_value("#graphics") == "cinematic"
    start = frame.evaluate("[s,life,score]")
    cinematic = frame.evaluate("[cv.width,cv.height,river.material.uniforms.strength.value]")
    assert cinematic[2] == 1, cinematic

    for mode in ("performance", "auto", "cinematic", "performance"):
        frame.select_option("#graphics", mode)
        assert frame.evaluate("[s,life,score]") == start
        assert parse_qs(urlsplit(frame.url).query)["quality"] == [mode]
        assert parse_qs(urlsplit(page.url).query)["quality"] == [mode]
        assert f"quality={mode}" in frame.locator("nav a").get_attribute("href")
        assert frame.evaluate("localStorage.getItem('relic-run.graphics.1')") == mode
        frame.tap("#primary")
        width, reflection = frame.evaluate("""() => {
          frame(last+25)
          return [cv.width,river.material.uniforms.strength.value]
        }""")
        if mode == "performance":
            assert width < cinematic[0] and reflection == 0, (width, reflection)
        else:
            assert reflection == 1
        if mode == "auto":
            # Simulate a GPU missing frames. The backbuffer, not the CSS
            # viewport or game clock, should adapt.
            reduced, client, before, after = frame.evaluate("""() => {
              const before=t
              for(let i=1;i<=60;i++)graphics.sample(last+100*i)
              return [cv.width,cv.clientWidth,before,t]
            }""")
            assert reduced < width and client == 860 and before == after
        if mode == "cinematic":
            assert width == cinematic[0]
        frame.tap("#pause")
    frame.tap("#primary")
    frame.tap("nav a")
    page.locator("#runLevel").wait_for(state="detached")
    assert "quality=performance" in page.locator("#jungle").get_attribute("href")
    assert page.evaluate("!!document.fullscreenElement")
    # Verify a fully extended jump from the close chase camera. The first
    # grate is burning as the explorer clears it on this fixed trajectory.
    page.goto(site + "temple.html?quality=cinematic")
    page.wait_for_function("state !== 'loading'", polling=100)
    peak, clearance, fades, hearts = page.evaluate("""() => {
      endIntro()
      keys.add('KeyW')
      let peak=0, clearance=1, jumped=false, fades=[]
      for(let i=0;i<100;i++){
        if(s>=vents[0]-2.51&&!jumped){action('Space'); jumped=true}
        for(let j=0;j<2;j++){t+=1/120;step(1/120)}
        moveActor();view(1/60);updateRuins(s)
        camera.updateMatrixWorld()
        if(jumped&&!on){
          peak=max(peak,h)
          const hat=bones.head.localToWorld(vec(0,.23,0)).project(camera)
          clearance=min(clearance,(1-hat.y)*.5)
        }
        const jet=fireJets[0]
        if(jet.burst.visible&&jet.aura.material.opacity<.887)fades.push(jet.aura.material.opacity)
      }
      return [peak,clearance,fades,life]
    }""")
    assert peak > 1.5 and clearance > .05 and hearts == 3, (peak, clearance, hearts)
    assert len(fades) > 3 and all(a > b for a, b in zip(fades, fades[1:])), fades
    print(f"Jump clearance {clearance:.1%}, {len(fades)} frames of trailing fire.")
    assert not errors, errors
    page.close()
    print("Cinematic, Performance, Auto, fullscreen, progress and shared links passed.")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:3000/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        try:
            check(browser, parser.parse_args().url.rstrip("/") + "/")
        finally:
            browser.close()
