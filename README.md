# DoseKeeper

A simulation of controller recovery and watchdog behavior on QNX.
[Watch the Linux demo and archived QNX results](https://youtu.be/2tzDvbu4KrA).
[Judge proof and limits](PROOF.md).

DoseKeeper is a QNX 8.0 simulation for exploring what happens when a controller exits, stops responding, or loses CPU time. The dashboard shows the simulated motor’s encoder, controller restarts and watchdog events during a run.

In one documented four-vCPU QEMU/KVM run, the simulated controller restarted three times and the encoder ended at the requested 2,000,000 nL. [Inspect the original run notes and timing measurements](https://github.com/himanshu748/dosekeeper/blob/6206c753a2411ef1b85695964ac710c2a8596dac/docs/run.md#measured-on-qemukvm-4-vcpus).

> Software simulation for the QNX Global Hackathon, Robotics & Medical category.

## Review the recorded QNX run

[Follow a controller restart](docs/recovery-walkthrough.md) to see the supervisor’s two recovery paths and check the measured outcomes against their source. For a three-case offline walkthrough, open [`web/evidence.html`](web/evidence.html) in a browser from a checkout.

The archived notes record 18 ms to recover after controller exit and 63 ms after a hang. These measurements come from one guest run.

On a host with GCC, `make -C qnx test` runs the portable parser, encoder,
interlock and checkpoint tests. GitHub Actions runs the same host suite.
For a native recording, use the [QNX setup](docs/run.md) and
[one-take shotlist](VIDEO_SHOTLIST.md).

[QNX Hackathon submission](https://devpost.com/software/dosekeeper) ·
[49-second demo](https://www.youtube.com/watch?v=2tzDvbu4KrA). The video runs the portable checkpoint code on Linux, then shows measurements from the earlier QNX 8.0 guest run. It does not show a fresh guest run.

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

Requirements: Linux x86_64 host with KVM, **QNX SDP 8.0** (free [QNX Everywhere](https://www.qnx.com/products/everywhere) licence), Node.js 18+.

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

## Licence

MIT
