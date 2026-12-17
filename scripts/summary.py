from pathlib import Path
import json
p = Path('public') if Path('public/data.js').exists() else Path('.')
seed = json.loads((p/'data.js').read_text().split('=', 1)[1].strip().rstrip(';'))
reg = json.loads((p/'generated/registry.json').read_text())
items = {}
for c in seed['companies'] + reg['companies'] + reg['aquaculture']:
    key = f"reg:{c['registration']}:{c.get('province') or ''}:{(c.get('name') or '').lower()}" if c.get('registration') else c['id']
    items[key] = c['province']
counts = {}
for province in items.values():
    counts[province] = counts.get(province, 0) + 1
summary = dict(status=reg['status'], generated_at=reg['generated_at'], companies=len(reg['companies']), aquaculture=len(reg['aquaculture']), total=len(items), provinces=counts)
(p/'generated/summary.json').write_text(json.dumps(summary))
