# DoseKeeper

DoseKeeper is a QNX 8.0 simulation of what happens when a controller crashes, hangs, or loses CPU time. Native message passing, heartbeat pulses, and sporadic scheduling let you compare how the controller, supervisor, and simulated motor behave under the same fault.

[Recorded QNX walkthrough](docs/recovery-walkthrough.md) · [Live QNX 8.0 demo (1:58)](https://youtu.be/34miCDZIfZU) · [Earlier Linux demo (0:49)](https://youtu.be/2tzDvbu4KrA) · [Judge proof and limits](PROOF.md) · [Devpost](https://devpost.com/software/dosekeeper)

## Verify in three steps

1. [Review the archived QNX results](docs/recovery-walkthrough.md): one four-vCPU QEMU/KVM run recorded three controller restarts and finished at the requested 2,000,000 nL.
2. [Run the portable tests](#quick-host-verification-no-qnx-sdk-needed) for the parser, simulated encoder, position interlock, and checkpoint recovery.
3. [Boot the QNX 8.0 simulator](docs/run.md) to inject faults in the live dashboard and inspect the encoder, restarts, and watchdog events yourself.

> Software simulation for the QNX Global Hackathon, Robotics & Medical category.

## Review the recorded QNX run

[Follow a controller restart on GitHub](docs/recovery-walkthrough.md) to see the supervisor’s two recovery paths and check the measured outcomes against their source. For the interactive offline version, open `web/evidence.html` in a browser from a checkout.

The archived notes record 18 ms to recover after controller exit and 63 ms after a hang. These measurements come from one guest run.

For a native recording, use the [QNX setup](docs/run.md) and
[one-take shotlist](VIDEO_SHOTLIST.md).

[The demo video](https://youtu.be/34miCDZIfZU) shows the live 2026-12-08 run on a QNX OS 8.0.0 guest: boot, the gateway reporting QNX 8.0.0, kill, hang, rogue load, budgeted load and the dose finishing at 2,000,000 nL.

## Evidence status

| Item | Status |
|---|---|
| QNX 8.0 build and fault run | One earlier QEMU/KVM guest run, recorded as written notes in [docs/run.md](docs/run.md#measured-on-qemukvm-4-vcpus) (first recorded in PR #1, commit c1c64aa). No raw logs from that run are in the repository. |
| Code changed since that run | Yes: the guardian's spawn-retry fix (commit 195bf08, 2026-12-06). It was exercised by a fresh live run on 2026-12-08 (below). |
| Fresh live QNX 8.0 run (2026-12-08) | [`evidence/2026-12-08/`](evidence/2026-12-08/README.md): raw `capture-run.sh` output from `main` (`2796ff0`) on a QNX OS 8.0.0 guest in QEMU 10.0.13 under software emulation (no KVM). One dose with a kill, a hang, a rogue load and a budgeted load finished at exactly 2,000,000 nL after five restarts (recoveries 24.6 ms after kill, 63.4 ms after hang). The earlier "about 1 ms lateness under budgeted load" figure was not reproduced under emulation; see the caveats there. Includes a 56 s screen recording. |
| Demo video | [The submission video](https://youtu.be/34miCDZIfZU) is a captioned 1:58 cut of the live 2026-12-08 guest run ([`docs/media/dosekeeper-qnx-demo.mp4`](docs/media/dosekeeper-qnx-demo.mp4)), built by `scripts/demo-video/build.sh` from the raw [screen recording](evidence/2026-12-08/screen-recording.mp4); every number on screen comes from that run's JSON snapshots. The earlier [0:49 video](https://youtu.be/2tzDvbu4KrA) shows the portable code on Linux plus the archived QNX numbers. A one-take plan for a new recording is in [VIDEO_SHOTLIST.md](VIDEO_SHOTLIST.md). |
| `/dev/tally` codelab | Run on a QNX 8.0.0 guest in QEMU on 11 Dec 2026: writes of 5 and 7 read back as `total 12 (2 writes)`, a bad write is rejected, and the path disappears after `slay` ([serial log](qnx/tutorial/tally-qnx-run.log)). |

To produce fresh raw evidence on a QNX 8.0 guest, start it with `scripts/run.sh` and, from a second terminal, run:

```sh
scripts/capture-run.sh evidence/$(date +%F)
```

The script drives start, kill, hang, rogue load and budgeted load through the gateway, saves every `/api/status` response verbatim with a timeline, copies the guest serial log, and records the host and QEMU versions. It refuses to run unless the gateway reports `sysname` `QNX`, and it never overwrites an existing directory.

## Quick host verification (no QNX SDK needed)

From the repository root, with GNU Make and GCC:

```sh
make -C qnx test
```

Expect `dose tests passed`. Open `web/evidence.html` directly from the checkout to browse the archived cases without an API or QNX guest. With Bash, curl, and Node.js 18+, run `node --test scripts/test-*.mjs` to check the proxy, evidence page, guest-readiness handling and the evidence-capture script with test doubles.

## What it shows

| You do this in the console | QNX does this | You see |
|---|---|---|
| **Kill controller** (`SIGKILL pumpd`) | `guardian` reaps and respawns `pumpd`; the new process reloads the prescription checkpoint and reads the simulated motor encoder | Compare the recovery time and delivered-volume counter across the restart |
| **Freeze controller** (`SIGSTOP pumpd`) | Once past startup grace, `guardian` kills and respawns a controller silent for more than the 40 ms heartbeat timeout | Compare the reported recovery time with the simulated motor’s 100 ms command timeout |
| **Rogue CPU load** (FIFO priority 60 on every CPU) | The controller (priority 50) can be starved; if commands stop for 100 ms, the simulated motor watchdog stops motion | Inspect deadline misses, simulated watchdog trips, and lag versus the requested dose |
| **Budgeted CPU load** (same load under `SCHED_SPORADIC`, 2 ms / 10 ms) | The scheduler drops the load below the controller once its budget is spent | Compare recent tick lateness and additional deadline misses against the rogue window |

## Architecture

Five processes, each in its own address space:

| Process | Role | Priority | QNX features |
|---|---|---|---|
| `motor_sim` | Simulated pump hardware: integrates volume in nanolitres, hard position interlock, 100 ms hardware watchdog | FIFO 62 | `name_attach()`, `MsgReceive()`/`MsgReply()`, timer pulses |
| `pumpd` | Dose controller: 100 Hz control thread + `/dev/pump` resource manager | FIFO 50 / 20 | `resmgr_attach()`, `iofunc_*`, `MsgSend()`, `MsgSendPulse()` heartbeat, priority-inheriting mutex |
| `guardian` | Watchdog: spawns, reaps and respawns `pumpd`; kills it if heartbeats stop | FIFO 55 | `posix_spawn()`, `waitpid()`, heartbeat and timer pulses |
| `loadgen` | CPU hog, rogue or budgeted | FIFO 60 or SPORADIC 60→8 | `SCHED_SPORADIC` budgets |
| `gateway` | HTTP/JSON API for the dashboard; talks to the controller only through `/dev/pump` | FIFO 10 | POSIX sockets, signals for fault injection |

How the simulation limits motion across a controller crash:

1. **The controller holds no dose state in RAM.** Delivered volume = motor encoder − encoder value at start. The prescription (rate, volume, start position) is checkpointed in shared memory, double-buffered and CRC-32 protected, so a crash mid-write falls back to the previous slot.
2. **The simulated interlock caps encoder position.** Every command carries an absolute stop position; the simulated motor clamps advancement to that position.
3. **The simulated motor watchdog stops motion** after 100 ms without a command. The interlock and watchdog model software behavior; they do not verify physical delivery accuracy, medical safety, or behavior outside the tested faults.
4. **Input is validated at the trust boundary.** `/dev/pump` rejects rates above 999.9 mL/h, volumes above 1000 mL and anything malformed with `EINVAL`.

## Build and run

Requirements: Linux x86_64 host (KVM recommended; `scripts/run.sh` falls back to slower software emulation without it), **QNX SDP 8.0** (free [QNX Everywhere](https://www.qnx.com/products/everywhere) licence), `make`, `qemu-system-x86_64`, `curl`, and Node.js 18+.

```sh
source ~/qnx800/qnxsdp-env.sh
make -C qnx                      # qcc -Vgcc_ntox86_64: motor_sim pumpd guardian loadgen gateway
make -C qnx test                 # host unit tests for the dose logic
```

The image and QEMU scripts are in `scripts/`; see [docs/run.md](docs/run.md).

Talk to the controller directly on the target:

```sh
echo "start 360 6" > /dev/pump   # 360 mL/h, 6 mL
cat /dev/pump                    # JSON status
echo "start 2000 6" > /dev/pump  # rejected: Invalid argument
```

## Codelab

[Your first QNX resource manager in 30 minutes](docs/tutorial-first-resource-manager.md) — the **Best Codelab / Tutorial** entry. Build and test a standalone `/dev/tally` device on QNX 8.0 using the same resource-manager pattern as `/dev/pump`.

## AI assistance

Devin (Cognition) sessions wrote much of the implementation, tests, dashboard and demo documentation (`devin/*` branches in the history), and OpenAI Codex assisted with the judge walkthrough, documentation checks and demo preparation. All changes were reviewed and merged by the author. The simulator does not run AI.

## Licence

MIT
