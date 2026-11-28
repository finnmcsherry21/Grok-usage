#!/bin/bash
# Weekly refresh, offline part. Run AFTER the bot-tool steps in collector/REFRESH.md
# (transcript page dumps exist in the bot assets dir and inputs/subscription_<date>.json is saved).
set -euo pipefail
cd "$(dirname "$0")"
export GU_PRIVATE=${GU_PRIVATE:-/workspace/grok-usage-data/private_scratch/}
export GU_DUMPS=${GU_DUMPS:-/workspace/grok-usage-data/raw_tmp/dumps/}
export GU_OUT=${GU_OUT:-/workspace/grok-usage-data/dataset/}
python3 coverage.py | grep -v '^WARN' | tee /tmp/gu_cov.txt   # moves dumps out of assets, prints gaps
if grep -qE 'missing [1-9]' /tmp/gu_cov.txt; then echo "GAPS: fetch the missing ranges (see REFRESH.md step 2) and rerun"; exit 2; fi
python3 merge.py
python3 extract.py
python3 fetch_github.py
python3 build_dataset.py
python3 leak_scan.py
# remove raw text once features are extracted
rm -f "$GU_DUMPS"*.txt "$GU_PRIVATE"*_*.jsonl "$GU_PRIVATE"[A-Z]*.jsonl
echo "refresh complete -> $GU_OUT"
