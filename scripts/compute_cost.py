import json
from collections import defaultdict

base = r'C:\Users\Rashidali\Desktop\PERSONAL\Writedown\scripts\usage\exports\2026-12-05T09-26-56-675Z'
ex = json.load(open(base + r'\executions.json'))
meas = [e for e in ex if not e['is_warmup']]

# Verified Google AI Studio pricing (Standard tier, per 1M text tokens), as of late 2026
PRICING = {
    'gemini-3.5-flash-lite': {'input': 0.30, 'output': 2.50},
    'gemini-3.1-flash-lite': {'input': 0.25, 'output': 1.50},
    # gemini-3-flash-preview: one-off test, no public standard pricing
}

def agent(s):
    return s.split('-')[0]

def compute_cost(prompt_tokens, cand_tokens, model):
    if model not in PRICING:
        return None
    p = PRICING[model]
    return prompt_tokens / 1e6 * p['input'] + cand_tokens / 1e6 * p['output']

per_agent_model = defaultdict(list)
per_agent_complexity = defaultdict(lambda: defaultdict(list))
per_agent_costs = defaultdict(list)
per_complexity_costs = defaultdict(list)

for e in meas:
    if e['total_prompt_tokens'] is None or e['total_candidates_tokens'] is None:
        continue
    a = agent(e['scenario_id'])
    c = e['complexity']
    model = e['models']
    # models is a JSON string like '["gemini-3.5-flash-lite"]'
    import json as _json
    try:
        models_list = _json.loads(model)
    except Exception:
        models_list = []
    model_name = models_list[0] if models_list else 'unknown'
    cost = compute_cost(e['total_prompt_tokens'], e['total_candidates_tokens'], model_name)
    toks = e['total_prompt_tokens'] + e['total_candidates_tokens']
    per_agent_model[(a, model_name)].append((e['scenario_id'], e['total_prompt_tokens'], e['total_candidates_tokens'], cost))
    per_agent_complexity[a][c].append(toks)
    if cost is not None:
        per_agent_costs[a].append(cost)
        per_complexity_costs[c].append(cost)

print("=== Per-execution model distribution ===")
for (a, m), lst in sorted(per_agent_model.items()):
    print(f"{a}: {m} -> {len(lst)} executions")

print("\n=== Per-agent: avg tokens & cost ===")
for a in ['SA', 'AC', 'RA', 'PPT', 'RB']:
    costs = per_agent_costs[a]
    if costs:
        print(f"{a}: n={len(costs)}, avg_cost=$ {sum(costs)/len(costs):.5f}, max_cost=$ {max(costs):.5f}")

print("\n=== Agent x Complexity avg tokens (verified) ===")
for a in ['SA', 'AC', 'RA', 'PPT', 'RB']:
    for c in ['simple', 'moderate', 'large', 'intensive']:
        v = per_agent_complexity[a][c]
        if v:
            print(f"{a}-{c}: n={len(v)}, avg={sum(v)/len(v):.1f} tokens")

print("\n=== Overall estimated API cost ===")
total_cost = sum(sum(v) for v in per_agent_costs.values())
total_cost_n = sum(len(v) for v in per_agent_costs.values())
print(f"Total estimated API cost for {total_cost_n} executions: ${total_cost:.4f}")
print(f"Average per execution: ${total_cost/total_cost_n:.5f}")

# Blended effective rate using actual model pricing
total_prompt = sum(e['total_prompt_tokens'] for e in meas if e['total_prompt_tokens'] is not None)
total_cand = sum(e['total_candidates_tokens'] for e in meas if e['total_candidates_tokens'] is not None)
print(f"\nOverall: prompt={total_prompt:,}, candidates={total_cand:,}, total={total_prompt+total_cand:,}")
print(f"Blended rate (actual model pricing): ${(total_cost/((total_prompt+total_cand)/1e6)):.4f}/M tokens")