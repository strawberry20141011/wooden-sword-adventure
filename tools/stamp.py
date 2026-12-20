# 고친 파일은 브라우저가 옛것을 쓰지 않게, index.html에 파일마다 내용 지문(?v=...)을 붙여요
# 깃허브에 올리기 전에 한 번 실행: python tools/stamp.py
import hashlib, io, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def h(path):
    return hashlib.sha1(open(os.path.join(ROOT, path), 'rb').read()).hexdigest()[:8]
p = os.path.join(ROOT, 'index.html')
s = io.open(p, encoding='utf-8').read()
m = re.search(r'(<script type="importmap">\s*)(\{.*?\})(\s*</script>)', s, re.S)
imap = json.loads(m.group(2))
imp = {k: v for k, v in imap['imports'].items() if not k.startswith('./js/')}
for f in sorted(os.listdir(os.path.join(ROOT, 'js'))):
    if f.endswith('.js'):
        imp['./js/' + f] = './js/' + f + '?v=' + h('js/' + f)
imap['imports'] = imp
s = s[:m.start(2)] + json.dumps(imap, ensure_ascii=False, indent=1) + s[m.end(2):]
s = re.sub(r'src="js/main\.js(\?v=\w+)?"', 'src="js/main.js?v=' + h('js/main.js') + '"', s)
s = re.sub(r'href="style\.css(\?v=\w+)?"', 'href="style.css?v=' + h('style.css') + '"', s)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
