# Converte shots/conferir.html em shots/conferir.png com o Edge (Playwright).
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1160, "height": 300})
    pg.goto("file:///" + os.path.abspath("shots/conferir.html").replace("\\", "/"))
    pg.screenshot(path="shots/conferir.png", full_page=True)
    b.close()
