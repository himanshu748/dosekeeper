#!/usr/bin/env bash
# Capture raw evidence from a running DoseKeeper QNX 8.0 guest.
#
# Usage:  scripts/capture-run.sh <new-output-dir>
# Needs:  a guest started with scripts/run.sh (gateway forwarded to 127.0.0.1:8080), curl, node.
#
# The script drives the documented fault sequence (start, kill, hang, rogue load,
# budgeted load), saves every /api/status response verbatim, copies the guest
# serial log, and records host/QEMU versions. It refuses to run unless the
# gateway reports sysname "QNX", so it cannot produce evidence from anything else.
set -euo pipefail

out=${1:?usage: scripts/capture-run.sh <new-output-dir>}
api=${DOSEKEEPER_API:-http://127.0.0.1:8080/api}
pause=${CAPTURE_SLEEP:-sleep}
done_timeout=${CAPTURE_DONE_TIMEOUT:-120}
rate=${CAPTURE_RATE:-360}
vtbi=${CAPTURE_VTBI:-2}

if [[ -e $out ]]; then
  echo "refusing to overwrite existing path: $out" >&2
  exit 2
fi

fetch() { curl --fail --silent --show-error --max-time 5 "$@"; }
field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);const v=process.argv[1].split(".").reduce((o,k)=>o==null?o:o[k],j);console.log(v==null?"":v)})' "$1"; }

probe=$(fetch "$api/status") || { echo "gateway not reachable at $api" >&2; exit 3; }
sysname=$(printf '%s' "$probe" | field os.sysname)
if [[ $sysname != QNX ]]; then
  echo "gateway reports sysname '$sysname', not QNX; refusing to capture" >&2
  exit 4
fi

mkdir -p "$out"
step=0
snap() {
  step=$((step + 1))
  local name
  name=$(printf '%02d-%s.json' "$step" "$1")
  fetch "$api/status" > "$out/$name"
  printf '%s\t%s\n' "$(date -u +%FT%TZ)" "$name" >> "$out/timeline.tsv"
}
act() {
  printf '%s\tPOST %s\n' "$(date -u +%FT%TZ)" "$1" >> "$out/timeline.tsv"
  fetch -X POST "$api/$1" >> "$out/actions.log"
  echo >> "$out/actions.log"
}

{
  echo "captured_utc_start: $(date -u +%FT%TZ)"
  echo "host_uname: $(uname -srm)"
  echo "qemu: $( (qemu-system-x86_64 --version 2>/dev/null || echo unknown) | head -1)"
  echo "api: $api"
  echo "dose: rate=${rate} mL/h vtbi=${vtbi} mL"
} > "$out/meta.txt"

snap before
act "start?rate=${rate}&vtbi=${vtbi}"; $pause 3; snap running
act fault/kill;                         $pause 2; snap after-kill
act fault/hang;                         $pause 2; snap after-hang
act "load?mode=rogue";                  $pause 4; snap after-rogue
act "load?mode=budgeted";               $pause 16; snap after-budgeted

state=""
for ((i = 0; i < done_timeout; i++)); do
  state=$(fetch "$api/status" | field pump.state)
  [[ $state == DONE || $state == ALARM ]] && break
  $pause 1
done
snap final
echo "final_state: ${state:-unknown}" >> "$out/meta.txt"
echo "captured_utc_end: $(date -u +%FT%TZ)" >> "$out/meta.txt"

console=${VM_DIR:-$HOME/dosekeeper-vm}/console.log
if [[ -f $console ]]; then cp "$console" "$out/console.log"; else echo "console.log not found at $console" >> "$out/meta.txt"; fi

echo "Saved $(ls "$out" | wc -l) files to $out (final pump state: ${state:-unknown})"
