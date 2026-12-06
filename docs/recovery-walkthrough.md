# Follow a controller restart on QNX 8.0

A simulated motor keeps its own position counter. If the controller process exits, its replacement can ask the motor how far it has moved. In one four-vCPU QEMU/KVM run, the controller restarted three times and the final counter reached the requested 2,000,000 nL. The measurements below come from the [archived run notes](https://github.com/himanshu748/dosekeeper/blob/6206c753a2411ef1b85695964ac710c2a8596dac/docs/run.md#measured-on-qemukvm-4-vcpus).

## Where recovery starts

```mermaid
flowchart TD
    Exit["Controller exits"] --> Reap["Supervisor reaps child"]
    Hang["Heartbeat stops"] --> Kill["Supervisor terminates stalled child"]
    Kill --> Reap
    Reap --> Start["Start replacement controller"]
    Start --> Read["Read shared checkpoint and motor position"]
```

The supervisor watches for both child exits and heartbeat timeouts. After it starts a replacement, the controller loads the checkpoint, reads the simulated motor position and records the recovery interval on its first successful exchange. [Supervisor restart](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/guardian.c#L34-L50) · [Heartbeat handling](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/guardian.c#L81-L92) · [Checkpoint read](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/pumpd.c#L207-L223) · [Recovery event](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/pumpd.c#L96-L113)

## What the guest recorded

| Event | Written observation | What to inspect |
|---|---|---|
| Controller exit | 18 ms recovery | The supervisor starts another process after the child exits. |
| Controller hang | 63 ms recovery | The supervisor detects a missing heartbeat before it replaces the stalled child. |
| CPU starvation | 12 ms recovery and one simulated motor watchdog trip | The motor independently stops when its command deadline expires. [Watchdog code](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/motor_sim.c#L33-L45) |

The notes also describe a 15-second budgeted-load comparison and late ticks in an idle guest. The host scheduler affects these timings. This is a written account of an emulator run. The [49-second video](https://youtu.be/2tzDvbu4KrA) shows checkpoint recovery on Linux and presents the archived QNX results; it does not show a native guest restart. [Load scheduling code](https://github.com/himanshu748/dosekeeper/blob/7ad16930a2aabb3efac185a3f2358adb06647411/qnx/loadgen.c#L30-L45) · [Native recording procedure](../VIDEO_SHOTLIST.md)
