# Judge proof

A simulation of controller recovery and watchdog behavior on QNX.

[Watch the live QNX 8.0 run (1:58)](https://youtu.be/34miCDZIfZU) · [Codelab: your first QNX resource manager](docs/tutorial-first-resource-manager.md).

| Claim | Evidence | How to verify |
| --- | --- | --- |
| On a live QNX OS 8.0.0 guest, the guardian brought the controller back after a kill, a hang and a rogue load, and the dose still finished at exactly the requested amount. | [`evidence/2026-12-08/`](evidence/2026-12-08/README.md): `/api/status` after each step, timeline, serial console, 56 s screen recording | In `capture/07-final.json`, `pump.delivered_nl` and `pump.encoder_nl` are both 2,000,000 with `pump.restarts` 5. The step snapshots show recoveries of 24.6 ms after the kill and 63.4 ms after the hang. |
| The submission video is that run, not a mock-up. | [YouTube (1:58)](https://youtu.be/34miCDZIfZU) · [`docs/media/dosekeeper-qnx-demo.mp4`](docs/media/dosekeeper-qnx-demo.mp4) · [`scripts/demo-video/`](scripts/demo-video/) | It is cut from `evidence/2026-12-08/screen-recording.mp4`, and every number on screen comes from that run's JSON snapshots. |
| The codelab works on QNX 8.0 as written (Best Codelab / Tutorial). | [Codelab](docs/tutorial-first-resource-manager.md) · [serial log](qnx/tutorial/tally-qnx-run.log) | On 2026-12-11 the log shows `uname -sr` = `QNX 8.0.0`, then writes of 5 and 7 reading back as `total 12 (2 writes)`. A bad write fails with `Invalid argument`, and `/dev/tally` is gone after `slay`. |
| An earlier QEMU/KVM run produced faster recoveries. | [Pinned run notes](https://github.com/himanshu748/dosekeeper/blob/6206c753a2411ef1b85695964ac710c2a8596dac/docs/run.md#measured-on-qemukvm-4-vcpus) · [walkthrough](docs/recovery-walkthrough.md) | It recorded an 18 ms exit, a 63 ms hang and a 12 ms starvation recovery. These are written notes only, with no raw logs. |

**Host checks (no SDK):** `make -C qnx test && node --test scripts/test-*.mjs`, which also run in CI.

**Limits.** The 2026-12-08 run used software emulation without KVM, and there was only one run. It is not a timing benchmark. The "about 1 ms lateness under budgeted load" figure from the KVM notes was not reproduced (see the [caveats](evidence/2026-12-08/README.md#caveats)). This is a simulation with a simulated pump. It is not medical-device evidence.
