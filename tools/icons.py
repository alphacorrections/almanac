"""Makes the app's icons from tools/icon.svg. Run it after changing the drawing: python3 tools/icons.py (needs Playwright)."""
import os, re
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
art = open(os.path.join(ROOT, "tools/icon.svg")).read()
back = re.search(r"<defs>.*?</defs>(<rect[^>]*/>)+", art).group(0)
# Android can crop a maskable icon to a circle, so there the letter is drawn a little smaller on the same sky.
small = art.replace(back, back + '<g transform="translate(256 256) scale(.86) translate(-256 -256)">').replace("</svg>", "</g></svg>")
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, svg in (("apple-touch-icon.png", 180, art), ("icon-192.png", 192, art), ("icon-512.png", 512, art), ("icon-maskable-512.png", 512, small)):
        page = b.new_page(viewport={"width": size, "height": size})
        page.set_content(f'<body style="margin:0">{svg.replace("<svg ", f"<svg style=display:block width={size} height={size} ", 1)}</body>')
        page.screenshot(path=os.path.join(ROOT, name))
    b.close()
