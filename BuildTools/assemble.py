"""Bundle the HTML so the native effect and standalone controller stay identical."""
from pathlib import Path
import sys
root = Path(__file__).resolve().parents[1]
web = root / 'Web'
def read(name):
    return (web / name).read_text(encoding='utf-8')
html = read('index.in')
for key,files in dict(STYLE=['console.css'],CORE=['core.js','live.js','tracker.js','take.js','settings.js','poses.js','webm.js','bounce.js'],PAINT=['paint.js','overlay.js'],AUDIO=['dsp.js','audio.js'],APP=['app.js','instance.js','response.js','desk.js','routing.js','patch.js','calibrate.js','connections.js','timeline.js','proof.js','film.js','vision.js','controller.js']).items():
    html = html.replace('/*'+key+'*/','\n'+'\n'.join(map(read,files))+'\n')
target = Path(sys.argv[1]) if len(sys.argv)>1 else root / 'Gestalt.html'
target.write_bytes(html.encode('utf8'))
print('Built Gestalt.html', len(html), 'characters')
