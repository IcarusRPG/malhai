from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1280, "height": 640})
    pg.goto("file:///" + os.path.abspath("shots/zoom.html").replace("\\", "/"))
    pg.screenshot(path=os.environ.get("ZOOM_SAIDA", "shots/zoom.png"), full_page=True)
    b.close()
