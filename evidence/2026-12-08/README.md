# QNX 8.0 live run, 2026-12-08

Raw output of `scripts/capture-run.sh` against a live QNX OS 8.0.0 `x86pc` guest started with `scripts/run.sh` (image built by `scripts/build-image.sh` with QNX SDP 8.0.0, `qcc -Vgcc_ntox86_64`, `mkqnximage --type=qemu`). Code: `main` at `2796ff0`.

Host: QEMU 10.0.13 under software emulation (`-cpu max`, 4 guest CPUs on an 8-core host). The build host had no working KVM, so this run is **not** comparable to the earlier QEMU/KVM notes in `docs/run.md`.

| Path | What it is |
|---|---|
| `capture/01-before.json` ... `capture/07-final.json` | Verbatim `/api/status` after each step |
| `capture/timeline.tsv`, `capture/actions.log`, `capture/meta.txt` | UTC step timeline, API replies, host/QEMU versions |
| `capture/console.log` | Guest serial console |
| `screen-recording.mp4` | 56 s screen recording (1280x720) of this run: the guest booting on its serial console, the `capture-run.sh` steps, and the dashboard connected to the guest. Recorded with `record-session.sh` + ffmpeg `x11grab` on a virtual display. Raw material, not a submission video. |
| `record-session.sh` | The script that was shown in the recorded terminal |

## What the snapshots show

Dose: 360 mL/h, 2 mL target (`vtbi_nl` 2,000,000).

| Step | State | Delivered (nL) | Restarts | Last recovery |
|---|---|---|---|---|
| after start | RUNNING | 301,060 | 0 | - |
| after `fault/kill` | RUNNING | 504,282 | 1 | 24.6 ms |
| after `fault/hang` | RUNNING | 706,787 | 2 | 63.4 ms |
| after rogue load | RUNNING | 822,112 | 3 (motor watchdog tripped once) | 23.6 ms |
| after budgeted load | DONE | 2,000,000 | 5 (watchdog tripped twice) | 76.6 ms |

The dose finished at exactly 2,000,000 nL (`encoder_nl` also 2,000,000) with five controller restarts.

## Caveats

- Software emulation adds scheduling jitter. In this run the controller was also declared hung once right as the budgeted load started and once about 11 s into it (events in `07-final.json`), so the "late ticks stay about 1 ms per second under budgeted load" figure in `docs/run.md` was **not** reproduced here (`late_max_us` 10,927 in the budgeted phase). Do not quote that figure as confirmed by this run.
- Single run. Not a benchmark and not medical-device evidence.
- The `/dev/tally` codelab was not run in this session.
