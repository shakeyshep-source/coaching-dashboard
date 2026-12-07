"""Bundle the site into one small self-contained HTML file for phones.

    python3 build.py            -> dist/severn-ac.html

The folder version (index.html + css/ js/ assets/ vendor/) is what a web host would serve.
The single file is for previewing on a phone or sending round, so it is squeezed:
images re-encoded as WebP and stored once each, three.js gzipped (unpacked in the
browser), and the body font left to the phone's own system font.
"""
import base64, gzip, io, json, os, re
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))

# max pixel size, WebP quality, per image in the bundle
IMG = {
    "coin-face.jpg": (768, 72), "team-2026.jpg": (880, 44), "teams-collage.jpg": (640, 44),
    "sutton-park.jpg": (820, 44), "cranham-collage.jpg": (680, 46), "xc-runner.jpg": (720, 50),
    "xc-start.jpg": (1000, 50), "road-pack.jpg": (900, 48), "kit-tee.jpg": (560, 58),
    "kit-vest.jpg": (361, 68), "crest.png": (300, 82), "crest-160.png": (120, 85), "favicon.png": (64, 90),
}


def b64(data):
    return base64.b64encode(data).decode()


def webp_uri(rel):
    name = os.path.basename(rel)
    size, q = IMG.get(name, (900, 55))
    im = Image.open(os.path.join(ROOT, rel))
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    im.thumbnail((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=q, method=6)
    return "data:image/webp;base64," + b64(buf.getvalue())


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def build():
    html = read("index.html")

    # CSS: Anton inlined, Inter dropped (system font fallback), crest fallback as WebP
    css = read("css/style.css")
    css = re.sub(r'@font-face \{ font-family: "Inter";[^}]*\}\n', "", css)
    css = css.replace('url("../assets/fonts/anton.woff2")',
                      'url("data:font/woff2;base64,%s")' % b64(open(os.path.join(ROOT, "assets/fonts/anton.woff2"), "rb").read()))
    css = css.replace('url("../assets/img/crest.png")', 'url("%s")' % webp_uri("assets/img/crest.png"))
    assert "../assets" not in css, "un-inlined asset left in CSS"

    html = re.sub(r'<link rel="preload"[^>]*>\n?', "", html)
    html = html.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n%s\n</style>" % css)
    html = html.replace('href="assets/img/favicon.png"', 'href="%s"' % webp_uri("assets/img/favicon.png"))
    html = html.replace('data-face="assets/img/coin-face.jpg"', 'data-face="%s"' % webp_uri("assets/img/coin-face.jpg"))

    # <img src="assets/..."> -> data-a="key"; each image stored once, set by a tiny script
    assets = {}
    def img(m):
        rel = m.group(1)
        key = os.path.splitext(os.path.basename(rel))[0]
        if key not in assets:
            assets[key] = webp_uri(rel)
        return 'data-a="%s"' % key
    html = re.sub(r'src="(assets/img/[^"]+)"', img, html)
    setter = ("<script>(function(A){var l=document.querySelectorAll('[data-a]');"
              "for(var i=0;i<l.length;i++)l[i].src=A[l[i].getAttribute('data-a')];})(%s);</script>" % json.dumps(assets))

    # three.js gzipped; unpacked with the browser's own DecompressionStream, then run inline
    three = b64(gzip.compress(open(os.path.join(ROOT, "vendor/three.min.js"), "rb").read(), 9))
    loader = ("<script>window.__three=(function(){try{"
              "var s=atob('%s'),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);"
              "return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()"
              ".then(function(c){var e=document.createElement('script');e.textContent=c;document.head.appendChild(e);"
              "if(!window.THREE)throw 0;});}catch(e){return Promise.reject(e);}})();</script>" % three)

    def inline(src):
        return read(src).replace("</script", "<\\/script")

    tail = (setter + "\n" + loader + "\n"
            "<script>\n" + inline("js/records.js") + "\n</script>\n"
            "<script>\n" + inline("js/main.js") + "\n</script>\n"
            "<script>\nwindow.__three.then(function(){\n" + inline("js/scene.js") +
            "\n},function(){document.documentElement.classList.add('no-webgl');});\n</script>\n")
    html = re.sub(r'<script src="vendor/three.min.js"></script>.*?<script src="js/main.js"></script>\n',
                  lambda m: tail, html, flags=re.S)
    assert 'src="assets/' not in html and 'src="js/' not in html and 'src="vendor/' not in html, "unbundled reference left"

    os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
    out = os.path.join(ROOT, "dist", "severn-ac.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote %s (%.2f MB)" % (out, os.path.getsize(out) / 1e6))


if __name__ == "__main__":
    build()
