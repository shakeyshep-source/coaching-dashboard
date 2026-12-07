"""Bundle the site into one self-contained HTML file (fonts, images, scripts inlined).

    python3 build.py            -> dist/severn-ac.html

The folder version (index.html + css/ js/ assets/ vendor/) is what a web host would serve;
the single file is for previewing on a phone or sending to the committee.
"""
import base64, mimetypes, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))
MIME = {".woff2": "font/woff2", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"}


def data_uri(path):
    ext = os.path.splitext(path)[1].lower()
    mime = MIME.get(ext) or mimetypes.guess_type(path)[0] or "application/octet-stream"
    with open(path, "rb") as f:
        return "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode())


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def inline_css(css, base_dir):
    def repl(m):
        ref = m.group(2)
        if not ref.startswith("../"):  # leave data: URIs, links and SVG fragment refs alone
            return m.group(0)
        return 'url("%s")' % data_uri(os.path.normpath(os.path.join(base_dir, ref)))
    return re.sub(r'url\((["\']?)([^)"\']+)\1\)', repl, css)


def build():
    html = read("index.html")
    css = inline_css(read("css/style.css"), os.path.join(ROOT, "css"))
    html = re.sub(r'<link rel="preload"[^>]*>\n?', "", html)
    html = html.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n%s\n</style>" % css)

    def script(m):
        src = m.group(1)
        return "<script>\n%s\n</script>" % read(src).replace("</script", "<\\/script")
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)

    def asset(m):
        return m.group(1) + data_uri(os.path.join(ROOT, m.group(2))) + m.group(3)
    html = re.sub(r'((?:src|href|data-face)=")(assets/[^"]+)(")', asset, html)

    os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
    out = os.path.join(ROOT, "dist", "severn-ac.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote %s (%.1f MB)" % (out, os.path.getsize(out) / 1e6))


if __name__ == "__main__":
    build()
