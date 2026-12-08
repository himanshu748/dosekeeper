# Judge proof

A simulation of controller recovery and watchdog behavior on QNX.

[Watch the Linux demo and archived QNX results](https://youtu.be/2tzDvbu4KrA).

| Claim | Evidence | How to verify |
| --- | --- | --- |
| One QNX 8.0 guest run produced checkpoint-recovery timings. | [Walkthrough](docs/recovery-walkthrough.md) · [Pinned run notes](https://github.com/himanshu748/dosekeeper/blob/6206c753a2411ef1b85695964ac710c2a8596dac/docs/run.md#measured-on-qemukvm-4-vcpus) | Trace the 18 ms exit, 63 ms hang, and 12 ms starvation recovery to the notes. The simulation finished at the requested 2,000,000 nL. |

**Limits.** The demo runs the portable flow on Linux. A fresh live QNX run (2026-12-08, software emulation) is in `evidence/2026-12-08/`; neither it nor the earlier archived run is a timing benchmark or medical-device evidence.
