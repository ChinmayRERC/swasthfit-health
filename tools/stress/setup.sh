#!/usr/bin/env bash
# Starts a throwaway LOCAL copy of SwasthFit's Supabase backend for the stress test. Needs Docker running.
# Nothing here touches the live project: the AI providers are swapped for tools/stress/fake-ai.mjs.
# The local auth server does not apply Supabase's per-IP sign-in limits (the hosted platform does), so those are
# covered from Supabase's documented values in README.md instead.
#
#   ./setup.sh        # start (first run downloads the Supabase images, about 3 GB)
#   ./setup.sh stop   # stop the local stack and delete its data
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(cd ../.. && pwd)
STACK="$PWD/.stack"

if [ "${1:-}" = stop ]; then supabase stop --workdir "$STACK" --no-backup; exit; fi

mkdir -p "$STACK"
[ -f "$STACK/supabase/config.toml" ] || (cd "$STACK" && supabase init --force >/dev/null)
rm -rf "$STACK/supabase/migrations" "$STACK/supabase/functions"
cp -R "$ROOT/supabase/migrations" "$ROOT/supabase/functions" "$STACK/supabase/"

# Point every AI call at the fake server on this Mac (the edge runtime runs inside Docker).
FAKE=http://host.docker.internal:8787
F="$STACK/supabase/functions"
sed -i '' "s#https://generativelanguage.googleapis.com/v1beta#$FAKE/gemini/v1beta#" "$F/_shared/gemini.ts"
sed -i '' "s#https://integrate.api.nvidia.com/v1/chat/completions#$FAKE/nvidia/v1/chat/completions#" "$F/_shared/nvidia.ts"
sed -i '' "s#httpOptions: { apiVersion: 'v1beta' }#httpOptions: { apiVersion: 'v1beta', baseUrl: '$FAKE/gemini' }#" "$F/live-token/index.ts"
grep -q "$FAKE" "$F/_shared/gemini.ts" "$F/_shared/nvidia.ts" "$F/live-token/index.ts" || { echo "could not redirect AI calls"; exit 1; }
printf 'GEMINI_API_KEY=fake\nNVIDIA_API_KEY=fake\n' > "$F/.env"

python3 - "$STACK/supabase/config.toml" <<'PY'
import re, sys
path = sys.argv[1]
s = open(path).read()
s = re.sub(r'^project_id = .*$', 'project_id = "swasthfit-stress"', s, count=1, flags=re.M)
s = s.split('\n# --- swasthfit stress ---')[0]
s += '\n# --- swasthfit stress ---\n'
# The live functions check sign-in in code and are deployed with verify_jwt off; keep that here.
for fn in ['agent', 'coach-vision', 'food-recognize', 'live-token', 'meals-store']:
    s += f'[functions.{fn}]\nverify_jwt = false\n'
s += '[edge_runtime.secrets]\nGEMINI_API_KEY = "fake"\nNVIDIA_API_KEY = "fake"\n'
open(path, 'w').write(s)
PY

supabase stop --workdir "$STACK" --no-backup >/dev/null 2>&1 || true
supabase start --workdir "$STACK" -x studio,imgproxy,mailpit,logflare,vector,storage-api,realtime,postgres-meta,supavisor
supabase status --workdir "$STACK" -o env > "$STACK/env" 2>/dev/null
echo "Local stack is up. Keys saved to tools/stress/.stack/env"
