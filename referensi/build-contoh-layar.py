"""Bangun meja-uwu.html dari meja-uwu.src.html dengan semua file suara ditanam sebagai base64.

Juga membuat halaman uji di folder nosnd/ (tanpa folder sounds) untuk membuktikan
halaman tidak lagi memuat file suara lewat jaringan.
"""
import base64
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
MOCK = HERE / "uwu-mockup"
SOUNDS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path("D:/uwu-game/public/sounds")

src = (MOCK / "meja-uwu.src.html").read_text(encoding="utf-8")
data = {p.stem: base64.b64encode(p.read_bytes()).decode("ascii") for p in sorted(SOUNDS.glob("*.mp3"))}
out = src.replace("__SOUND_DATA__", json.dumps(data, separators=(",", ":")))
assert "__SOUND_DATA__" not in out
(MOCK / "meja-uwu.html").write_text(out, encoding="utf-8")

script = re.findall(r"<script>(.*?)</script>", out, re.S)
(HERE / "check.js").write_text(script[0], encoding="utf-8")

head = ('<!doctype html><html lang="id"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}'
        'body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>')
page = head + out + "</body></html>"
(MOCK / "test.html").write_text(page, encoding="utf-8")

hook = """<script>
window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));addEventListener('unhandledrejection',e=>__errs.push('rej:'+String(e.reason)));
const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const log=[];try{
document.querySelector('#btnStart').click();
await W(4000);
document.querySelector('#btnDemo').click();
log.push('diag:'+document.querySelector('#sndDiag').textContent);
}catch(e){log.push('EXC:'+e.message)}
document.body.setAttribute('data-test',JSON.stringify({log,errs:__errs}));})();
</script>"""
nosnd = MOCK / "nosnd"
nosnd.mkdir(exist_ok=True)
(nosnd / "test-snd.html").write_text(page.replace("</body>", hook + "</body>"), encoding="utf-8")

print(f"{len(data)} file suara ditanam: {', '.join(data)}")
print(f"ukuran meja-uwu.html: {len(out.encode('utf-8')) / 1e6:.2f} MB")
