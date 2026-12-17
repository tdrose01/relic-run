"""Render each island and flight in Chromium. Save frames for visual review."""
from argparse import ArgumentParser
from pathlib import Path
from shutil import which
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright

parser = ArgumentParser(description=__doc__)
parser.add_argument("url", nargs="?", default="http://127.0.0.1:3000/")
parser.add_argument("--output", type=Path, required=True)
parser.add_argument("--quality", choices=("auto", "cinematic", "performance"), default="auto")
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1024, "height": 576})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(60_000)
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.add_init_script("window.requestAnimationFrame=()=>0")
    for chapter in ("creek", "ridge", "jungle", "falls", "temple", "coral", "frost", "eclipse"):
        page.goto(urljoin(args.url.rstrip("/") + "/", chapter + ".html?quality=" + args.quality))
        page.wait_for_function("state !== 'loading'", polling=100)
        page.evaluate("""()=>{
          endIntro()
          keys.add('KeyW')
          for(let i=0;i<23;i++){t+=.01;step(.01);view(.01)}
          frame(last+16)
        }""")
        assert page.input_value("#graphics") == args.quality
        assert page.evaluate("earthMat.map.image.naturalWidth > 0 && stoneMat.normalMap.image.naturalWidth > 0")
        assert page.evaluate("renderer.getRenderTarget() === null && renderer.shadowMap.autoUpdate")
        page.screenshot(path=args.output / (chapter + ".jpg"), quality=96)
        assert not errors, errors
        if page.evaluate("ridge"):
            page.evaluate("""()=>{
              s=gaps.find(g=>g[2]==='glide')[0]-.36
              a=trail(s);base=h=altitude(s);focus.set(a,h,-s)
              for(let i=0;i<115;i++){t+=.01;step(.01);view(.01)}
              if(!glide)throw Error('Wings did not deploy')
              frame(last+16)
            }""")
            page.screenshot(path=args.output / (chapter + "-flight.jpg"), quality=95)
            assert not errors, errors
        print(chapter, "passed", flush=True)
    browser.close()
