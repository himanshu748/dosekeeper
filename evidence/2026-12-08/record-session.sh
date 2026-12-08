#!/usr/bin/env bash
# Inner script shown inside the recorded terminal: boots the DoseKeeper QNX 8.0 guest with
# scripts/run.sh, tails the real serial console, then runs scripts/capture-run.sh against the live guest.
set -u
cd "$(dirname "$0")/../.."
OUT=${1:?capture dir}
VM=${VM_DIR:-$HOME/dosekeeper-vm}
clear
echo "DoseKeeper on QNX OS 8.0 - live run $(date '+%F %T %Z')"
echo "host: $(uname -srm) | $(qemu-system-x86_64 --version | head -1)"
echo "$ scripts/run.sh   (guest console below)"; echo
rm -f "$VM/console.log"; touch "$VM/console.log"
./scripts/run.sh > /tmp/dk-run.out 2>&1 &
tail -n +1 -f "$VM/console.log" 2>/dev/null &
TAIL=$!
until curl -fs --max-time 2 http://127.0.0.1:8080/api/status >/dev/null 2>&1 && curl -fs --max-time 2 http://127.0.0.1:3000 >/dev/null 2>&1; do sleep 1; done
sleep 2; kill $TAIL 2>/dev/null; clear
echo "$ curl http://127.0.0.1:8080/api/status   (QNX guest gateway)"
curl -s http://127.0.0.1:8080/api/status | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(JSON.stringify({os:j.os,pump:{state:j.pump.state,pid:j.pump.pid,motor_ok:j.pump.motor_ok}},null,2))})'
echo; echo "$ scripts/capture-run.sh $OUT"
./scripts/capture-run.sh "$OUT" > /tmp/dk-capture.out 2>&1 &
CAP=$!
until [ -f "$OUT/timeline.tsv" ]; do sleep 0.5; done
tail -n +1 -f "$OUT/timeline.tsv" &
TT=$!
wait $CAP; kill $TT 2>/dev/null; cat /tmp/dk-capture.out
echo; cat "$OUT/meta.txt"
echo; echo "Dashboard (right) is served from the same live guest."
sleep 10
