import json
import statistics
import math
from collections import defaultdict

base = r'C:\Users\Rashidali\Desktop\PERSONAL\Writedown\scripts\usage\exports\2026-12-05T09-26-56-675Z'
ex = json.load(open(base + r'\executions.json'))
meas = [e for e in ex if not e['is_warmup']]
print('total', len(ex), 'measured', len(meas), 'warmups', len(ex)-len(meas))

def agent(s):
    return s.split('-')[0]

g = defaultdict(list)
gc = defaultdict(list)
ga = defaultdict(list)  # agent x complexity

for e in meas:
    if e['total_tokens'] is None:
        continue
    a = agent(e['scenario_id'])
    c = e['complexity']
    t = e['total_tokens']
    g[a].append(t)
    gc[c].append(t)
    ga[(a, c)].append(t)

def pct(v, p):
    v = sorted(v)
    if len(v) == 1:
        return v[0]
    k = (len(v) - 1) * p
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return v[int(k)]
    return v[f] * (c - k) + v[c] * (k - f)

print('--- per agent (measured, tokens) ---')
for a in sorted(g):
    v = g[a]
    print(f"{a}: n={len(v)}, avg={sum(v)/len(v):.1f}, median={statistics.median(v):.1f}, p95={pct(v, 0.95):.1f}, min={min(v)}, max={max(v)}")

print()
print('--- per complexity (measured, tokens) ---')
for c in ['simple', 'moderate', 'large', 'intensive']:
    v = gc[c]
    print(f"{c}: n={len(v)}, avg={sum(v)/len(v):.1f}, median={statistics.median(v):.1f}, p95={pct(v, 0.95):.1f}, min={min(v)}, max={max(v)}")

print()
print('--- agent x complexity (measured, tokens) ---')
for a in ['SA', 'AC', 'RA', 'PPT', 'RB']:
    for c in ['simple', 'moderate', 'large', 'intensive']:
        v = ga[(a, c)]
        if v:
            print(f"{a}-{c}: n={len(v)}, avg={sum(v)/len(v):.1f}, median={statistics.median(v):.1f}, p95={pct(v, 0.95):.1f}")

# Also compute prompt/candidate breakdown per agent
print()
print('--- prompt vs candidates per agent ---')
for a in ['SA', 'AC', 'RA', 'PPT', 'RB']:
    prompt_sum = 0
    cand_sum = 0
    cnt = 0
    for e in meas:
        if agent(e['scenario_id']) == a and e['total_prompt_tokens'] is not None:
            prompt_sum += e['total_prompt_tokens']
            cand_sum += e['total_candidates_tokens']
            cnt += 1
    if cnt:
        print(f"{a}: n={cnt}, prompt={prompt_sum:.0f} ({100*prompt_sum/(prompt_sum+cand_sum):.1f}%), candidates={cand_sum:.0f} ({100*cand_sum/(prompt_sum+cand_sum):.1f}%), total={prompt_sum+cand_sum:.0f}")