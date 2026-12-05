import json
base=r'C:\Users\Rashidali\Desktop\PERSONAL\Writedown\scripts\usage\exports\2026-12-05T09-26-56-675Z'
ex=json.load(open(base+r'\analysis.json'))

# Model pricing from web search - verified 2026-12-04
# gemini-3.5-flash-lite: $0.30/1M input, $2.50/1M output
# gemini-3.1-flash-lite: $0.25/1M input, $1.50/1M output
# gemini-3-flash-preview: need to check

total_prompt = 0
total_candidates = 0
model_counts = {}
model_tokens = {}

for model_data in ex['models']:
    m = model_data['model']
    calls = model_data['stats']['calls']
    prompt = model_data['stats']['totalPromptTokens']
    candidates = model_data['stats']['totalCandidatesTokens']
    toks = model_data['stats']['totalTokens']
    model_counts[m] = calls
    model_tokens[m] = toks
    total_prompt += prompt
    total_candidates += candidates
    print(f"{m}: {calls} calls, prompt={prompt}, candidates={candidates}, total={toks}")

print()
print("Overall totals from models:")
print(f"prompt={total_prompt}, candidates={total_candidates}, combined={total_prompt+total_candidates}")

# From callTypes
for ct in ex['callTypes']:
    ctname = ct['callType']
    prompt = ct['stats']['totalPromptTokens']
    candidates = ct['stats']['totalCandidatesTokens']
    toks = ct['stats']['totalTokens']
    print(f"callType {ctname}: prompt={prompt}, candidates={candidates}, total={toks}, successful={ct['stats']['successful']}, failed={ct['stats']['failed']}")

# Check overall overall
print()
overall=ex['overall']
print(f"overall totalTokens={overall['totalTokens']}, totalTokensAvailableSum={overall['totalTokensAvailableSum']}")
print(f"overall totalPromptTokens={overall['totalPromptTokens']}, totalCandidatesTokens={overall['totalCandidatesTokens']}")