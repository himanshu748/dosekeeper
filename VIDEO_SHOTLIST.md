# DoseKeeper one-take recording

Target 2:30. Film the QNX 8.0 simulation using the actual console and keep the published video under three minutes.

## Rules this recording must meet (QNX Global Hackathon)

- [ ] Under 3:00 total. Judges are not required to watch past three minutes.
- [ ] Shows DoseKeeper **running on the QNX 8.0 guest**, not the Linux host build. Show `uname -a` in the guest serial console or the dashboard's OS line on screen.
- [ ] Public on YouTube, with that link pasted in the Devpost video field.
- [ ] No copyrighted music and no third-party logos or trademarks other than QNX. Silent or your own voice-over is fine.
- [ ] Say or show only numbers that appear on screen in this take. If they differ from the archived notes, the new numbers are the ones to use.

## Easiest path: let the capture script drive the faults

Start the guest with `scripts/run.sh`, open the dashboard at http://localhost:3000, start screen recording, then in a second terminal run:

```sh
scripts/capture-run.sh evidence/$(date +%F)
```

It starts a 2 mL dose at 360 mL/h, then kills the controller, freezes it, applies 3 s of rogue load and 15 s of budgeted load, and waits for the dose to finish, so the whole take is roughly 1:30 to 2:30. Keep the dashboard in frame throughout, then show the terminal summary and the repository URL. Commit the saved `evidence/<date>/` folder with the video link.

If you prefer to click the dashboard buttons yourself, follow the manual plan below instead.

## Set up

1. Follow [the build and run instructions](docs/run.md#1-install-sdp-80) on a Linux x86-64 host with QNX SDP 8.0, QEMU/KVM and Node.js. Open the target console and confirm it shows the QNX version reported by the gateway.
2. Rehearse with a simulation workload that stays active for about 110 seconds from the Start click. Keep the workload active through both 3-second rogue and 15-second budgeted windows. Begin the actual take before clicking Start.
3. Keep the OS version, simulated volume, recovery time, watchdog trips, deadline counts and event log legible at 1080p. Deadline counts reset when the controller restarts. Compare counts only within one controller generation and use the event log across restarts.

## One continuous take

| Time | Action | Keep on screen |
|---|---|---|
| 0:00–0:20 | Show QNX 8.0 and the ready controller. Click **Start infusion** in the simulator. | Target OS, controller PID and simulated volume increasing. |
| 0:20–0:40 | Click **Kill controller** and wait for recovery. | Old and new controller generation, recovery time and volume. |
| 0:40–1:00 | Click **Freeze controller** and wait for recovery. | Hang detection and watchdog counter. |
| 1:00–1:20 | Click **Rogue CPU load** and wait for the load to end and the console to recover. | Controller generation, deadline events and any motor watchdog trip. |
| 1:20–1:50 | Click **Budgeted CPU load** and wait for the full 15-second window. | Before and after deadline counts and observed tick lateness. |
| 1:50–2:30 | Let the simulated run complete and show the repository URL. | Terminal state, requested and delivered volume, event history. |

If a metric differs from the earlier run notes, show what the target reports. After recording, save frames from the same take showing the QNX identity, controller recovery, the two load windows and final simulated volume. Upload the continuous take publicly to YouTube for Devpost.

## Keep the recording evidence

Once the dashboard reports a ready simulator, open a second terminal on the QEMU host. These commands read the existing gateway and leave the simulated workload under the operator's control. Keep this terminal open for both snapshots.

```sh
capture_dir=$(mktemp -d "./dosekeeper-recording.XXXXXX")
curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8080/api/status --output "$capture_dir/before.json"
```

Immediately after filming the final simulated volume, with the same guest still running, save its final status and console log.

```sh
curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8080/api/status --output "$capture_dir/after.json"
cp "${VM_DIR:-$HOME/dosekeeper-vm}/console.log" "$capture_dir/console.log"
```

Keep the two JSON files and console log with the video from that take. The snapshots establish the endpoints. Use the continuous footage and event history for events between them. Check for command errors before treating a capture as evidence.
