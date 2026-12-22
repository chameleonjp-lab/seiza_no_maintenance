# 日本語の字を、作品で使う分だけ取り出して assets/fonts/ に置く。端末に日本語の字がなくても、中国語の形の漢字にならないようにするため。
# 日本語の文や名前を直したら動かす。使い方:
#   pip install fonttools brotli
#   python3 tools/font.py <Zen Maru Gothic の ttf を置いた場所>
# 元の字: https://github.com/google/fonts/tree/main/ofl/zenmarugothic の Medium と Bold（SIL Open Font License 1.1）
import sys, os, re, subprocess
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = sys.argv[1]
read = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
s = read('src/i18n/lang/ja.js') + read('src/i18n/lang/names-ja.js') + read('index.html') + '日本語年月日時分秒、。「」『』（）・…！？：〜ー―×→％＋−￥々'
s += ''.join(map(chr, [*range(0x20, 0x7f), *range(0x3041, 0x3097), *range(0x30a1, 0x30fd)]))
use = ''.join(sorted({c for c in s if ord(c) >= 32}))
open(os.path.join(R, 'tools/text/font-letters.txt'), 'w', encoding='utf-8').write(use + '\n')
for w in ('Medium', 'Bold'):
    out = os.path.join(R, f'assets/fonts/maru-{w.lower()}.woff2')
    subprocess.run([sys.executable, '-m', 'fontTools.subset', os.path.join(src, f'{next(f for f in os.listdir(src) if f.endswith(w + ".ttf"))}'), f'--text={use}', '--flavor=woff2', '--layout-features=kern,palt,liga', f'--output-file={out}'], check=True)
    print(w, len(use), '字', os.path.getsize(out), 'バイト')
