# DoseKeeper — Devpost submission draft

**Tagline:** Crash, freeze, or starve a simulated pump controller and compare how it recovers on QNX 8.0.

**Category:** Robotics & Medical

**Bonus prize focus:** Best Codelab / Tutorial. [Your first QNX resource manager in 30 minutes](https://github.com/himanshu748/dosekeeper/blob/main/docs/tutorial-first-resource-manager.md) teaches how to build, boot, and exercise the standalone `/dev/tally` device on a QNX 8.0 QEMU guest. It was run on a QNX 8.0.0 guest on 11 Dec 2026 ([serial log](https://github.com/himanshu748/dosekeeper/blob/main/qnx/tutorial/tally-qnx-run.log)). Use that URL in the designated Devpost codelab field.

## Inspiration

What should a replacement controller trust after a crash? DoseKeeper uses a simulated pump to make that question observable: a shared checkpoint stores the prescription, and an independent simulated encoder measures how far the motor has moved. No pump hardware or medical safety claim is involved.

## What it does

DoseKeeper runs a simulated infusion pump as five separate QNX 8.0 processes, each in its own address space:

- `pumpd` — the dose controller: a 100 Hz control thread plus a `/dev/pump` resource manager
- `motor_sim` — simulated pump hardware integrating volume in nanolitres, with a hard position interlock and a 100 ms hardware watchdog
- `guardian` — a watchdog that spawns, reaps and respawns the controller, and kills it if heartbeats stop
- `loadgen` — a CPU hog, rogue or running under a `SCHED_SPORADIC` budget
- `gateway` — an HTTP/JSON API so the live web console can inject faults

From the web console you can kill the controller (`SIGKILL`), freeze it (`SIGSTOP`), or flood every CPU with rogue or budgeted load — mid-infusion — and watch what the system does:

- **Kill:** the guardian respawns the controller; the new process reloads the prescription checkpoint and reads delivered volume back from the simulated motor encoder.
- **Freeze:** heartbeats stop and the supervisor replaces the stalled controller. Compare the recorded recovery interval with the simulated motor watchdog timeout.
- **Rogue load:** the controller can be starved; a simulated motor watchdog stops motion when commands stop, while the position interlock caps encoder advancement. This is not medical-device safety evidence.
- **Budgeted load:** the same load generator runs under a sporadic CPU budget. The console shows recent tick lateness, deadline events, and miss counts for the current controller generation.

## How we built it

During the November 2–December 15, 2026 submission period, the [November 25 implementation](https://github.com/himanshu748/dosekeeper/commit/c1c64aa) added the five QNX processes, dashboard, portable tests, and `/dev/tally` tutorial.

QNX 8.0 (QNX Everywhere SDP) on QEMU x86_64 (KVM when available, software emulation otherwise). The controller uses `resmgr_attach()` and the `iofunc_*` layer to serve `/dev/pump`; processes communicate with `MsgSend()`/`MsgReceive()`/`MsgReply()` and timer pulses; the watchdog uses `posix_spawn()` and `waitpid()`; CPU control uses FIFO priorities 50–62 and `SCHED_SPORADIC` budgets. The dashboard is a small static web app proxied to the gateway process. Build and run instructions, including the exact SDP baseline and QEMU invocation, are in `docs/run.md`.

## Evidence it really runs on QNX

Previously documented in the [QEMU/KVM run notes](run.md#measured-on-qemukvm-4-vcpus) for a four-vCPU guest:

- SIGKILL restart: **18 ms**, dose resumed exactly
- SIGSTOP hang detection+recovery: **63 ms**
- Rogue load: **12 ms** restart and one simulated motor watchdog trip
- Infusion completed at exactly **2,000,000 nL** delivered

During the budgeted-load window the notes report about 1 ms of worst lateness per second and one 7 ms late tick when the load process started. The notes also describe idle QEMU scheduling noise. `web/evidence.html` presents the historical measurements as a read-only page. Portable host tests verify the command parser, simulated encoder, position interlock, and checkpoint logic.

## Evidence status

The measurements above come from one earlier QNX 8.0 guest run and exist only as written notes. The guardian spawn-retry fix (commit 195bf08) landed after that run; a fresh live QNX 8.0 run on 2026-12-08 (QEMU software emulation, no KVM) finished one 2 mL dose at exactly 2,000,000 nL after five restarts, with raw files in `evidence/2026-12-08/`. That run did not reproduce the earlier budgeted-load lateness figure. `scripts/capture-run.sh` saves raw `/api/status` snapshots, a timeline and the guest serial log from a fresh run.

## Judge evidence

| [Equally weighted criterion](https://qnx.devpost.com/rules) | What to review |
| --- | --- |
| Technological Implementation | [`pumpd.c`](../qnx/pumpd.c) publishes a resource manager and sends motor commands; [`guardian.c`](../qnx/guardian.c) uses pulse-based heartbeats to supervise it. See the four-vCPU [archived run notes](https://github.com/himanshu748/dosekeeper/blob/6206c753a2411ef1b85695964ac710c2a8596dac/docs/run.md#measured-on-qemukvm-4-vcpus). |
| Design | The dashboard exposes fault controls, encoder progress, and recovery events. Open [`web/evidence.html`](../web/evidence.html) from a checkout for a guest-free walkthrough of the recorded cases. |
| Potential Impact | Embedded and robotics teams can use the simulation to teach controller recovery and compare best-effort CPU load with a QNX sporadic budget, without connecting to equipment. No clinical or physical validation is claimed. |
| Innovation & AI Creativity | Separating prescription checkpoints from the simulated motor encoder lets a replacement controller recover without estimating prior motion from process uptime. AI assisted development; the simulator does not run an AI feature. |

## Challenges we ran into

- Making crash recovery exact: the respawned controller must reconstruct state from the checkpoint *and* the motor encoder without double-counting volume delivered mid-write.
- Distinguishing a hang from a crash: heartbeat timing had to beat the hardware watchdog without false positives under legitimate scheduling jitter.
- Demonstrating schedulability, not just correctness: the sporadic-budget comparison only means something if both runs use identical load.

## Accomplishments we're proud of

Both recorded QNX 8.0 runs finished at exactly the configured volume (2,000,000 nL): the earlier QEMU/KVM run after three controller restarts, and the 2026-12-08 live run under software emulation after five (kill, hang, rogue load and two hang detections during budgeted load). The target console exposes the recovery intervals and motor watchdog events for that workload.

## What's next for DoseKeeper

A real hardware target (GPIO-driven pump on a supported board), dose-rate profiles with alarm bands, and a formal fault-injection matrix exportable as a test report.

## Built with

`c` `qnx` `qnx-8.0` `rtos` `resource-manager` `watchdog` `qemu` `embedded` `posix` `nodejs`

Devin AI assisted with implementation, tests, the dashboard and demo documentation. OpenAI Codex assisted with the judge walkthrough, documentation checks and demo preparation.

## Links

- Repository: https://github.com/himanshu748/dosekeeper
- Live showcase: https://himanshu748.github.io/dosekeeper/
- Codelab PR to qnx/codelabs: https://github.com/qnx/codelabs/pull/144
- Release v1.0.0: https://github.com/himanshu748/dosekeeper/releases/tag/v1.0.0
- Build/run evidence: https://github.com/himanshu748/dosekeeper/blob/main/docs/run.md
- Devpost project: https://devpost.com/software/dosekeeper
- Public video (Devpost video field): https://youtu.be/34miCDZIfZU (1:58, live QNX 8.0 guest run, 2026-12-08)
- Earlier video: https://www.youtube.com/watch?v=2tzDvbu4KrA (49 seconds, Linux build plus archived QNX numbers)
- Live QNX demo cut (1:58, built by `scripts/demo-video/build.sh` from the 2026-12-08 guest recording): [`docs/media/dosekeeper-qnx-demo.mp4`](https://github.com/himanshu748/dosekeeper/blob/main/docs/media/dosekeeper-qnx-demo.mp4); it is the YouTube video above.
