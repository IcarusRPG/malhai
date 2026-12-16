# Converte shots/*.html em PNG com o Edge (Playwright).
import glob, os, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1350, "height": 330})
    for f in sorted(glob.glob("shots/*.html")):
        pg.goto("file:///" + os.path.abspath(f).replace("\\", "/"))
        pg.screenshot(path=f[:-5] + ".png", full_page=True)
        print(f[:-5] + ".png")
    b.close()
