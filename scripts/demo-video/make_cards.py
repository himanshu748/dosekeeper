# Renders the title/info cards and caption overlays for scripts/demo-video/build.sh.
# Usage: python3 make_cards.py OUTPUT_DIR
from PIL import Image, ImageDraw, ImageFont
import sys, os
OUT = sys.argv[1]
W, H = 1280, 720
INTER = "/usr/share/fonts/opentype/inter/"
def f(name, size):
    for n in [name, "Inter-Regular.otf"]:
        p = INTER + n
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", size)
MONO = lambda s: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", s)
BG = (11, 17, 28); FG = (236, 241, 247); MUTED = (148, 163, 184); ACC = (94, 234, 212)

def card(name, lines):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    y = 0
    for kind, text in lines:
        if kind == "gap": y += text; continue
        font, col = {
            "h1": (f("Inter-Bold.otf", 64), FG), "h2": (f("Inter-SemiBold.otf", 40), FG),
            "acc": (f("Inter-SemiBold.otf", 30), ACC), "p": (f("Inter-Regular.otf", 30), FG),
            "m": (f("Inter-Regular.otf", 24), MUTED), "mono": (MONO(26), FG)}[kind]
        d.text((90, y), text, font=font, fill=col)
        y += font.size + 16
    im.save(os.path.join(OUT, name))

card("01-title.png", [("gap", 190), ("acc", "QNX Global Hackathon · Robotics & Medical"), ("gap", 10),
    ("h1", "DoseKeeper"), ("h2", "Crash, freeze or starve a pump controller"), ("h2", "and watch QNX 8.0 recover it"), ("gap", 30),
    ("m", "Live run on a QNX OS 8.0.0 guest in QEMU, recorded 8 Dec 2026."),
    ("m", "Teaching simulation. No pump hardware and no medical-device claim.")])

card("02-arch.png", [("gap", 70), ("h2", "Five QNX processes, each in its own address space"), ("gap", 20),
    ("mono", "motor_sim  FIFO 62  simulated pump, interlock, 100 ms watchdog"),
    ("mono", "pumpd      FIFO 50  100 Hz controller + /dev/pump resmgr"),
    ("mono", "guardian   FIFO 55  posix_spawn, heartbeat pulses, respawn"),
    ("mono", "loadgen    FIFO 60  CPU hog, rogue or SCHED_SPORADIC budget"),
    ("mono", "gateway    FIFO 10  HTTP/JSON API for the web console"), ("gap", 24),
    ("p", "MsgSend / MsgReceive / MsgReply, timer and heartbeat pulses."),
    ("p", "The controller keeps no dose state in RAM: a CRC-32 checkpoint"),
    ("p", "plus the motor encoder let a new process resume exactly.")])

card("11-results.png", [("gap", 60), ("h2", "What the guest reported (/api/status snapshots)"), ("gap", 16),
    ("mono", "step            delivered nL  restarts  last recovery"),
    ("mono", "start                301,060         0  -"),
    ("mono", "SIGKILL pumpd        504,282         1  24.6 ms"),
    ("mono", "SIGSTOP pumpd        706,787         2  63.4 ms"),
    ("mono", "rogue FIFO load      822,112         3  23.6 ms"),
    ("mono", "budgeted load      2,000,000         5  76.6 ms  DONE"), ("gap", 20),
    ("p", "Dose finished at exactly 2,000,000 nL; encoder agrees."),
    ("m", "Single run under QEMU software emulation (no KVM): not a benchmark."),
    ("m", "Raw JSON, timeline and serial log: evidence/2026-12-08/ in the repo.")])

card("12-codelab.png", [("gap", 170), ("acc", "Bonus: Best Codelab / Tutorial"), ("gap", 6),
    ("h2", "Your first QNX resource manager in 30 minutes"), ("gap", 16),
    ("p", "Build a standalone /dev/tally device on QNX 8.0 with"),
    ("p", "resmgr_attach() and iofunc_*, the same pattern as /dev/pump."),
    ("m", "docs/tutorial-first-resource-manager.md")])

card("13-end.png", [("gap", 210), ("h1", "DoseKeeper"), ("gap", 10),
    ("p", "github.com/himanshu748/dosekeeper"), ("gap", 20),
    ("m", "QNX SDP 8.0 · qcc -Vgcc_ntox86_64 · QEMU x86_64 · MIT licence"),
    ("m", "Built with AI assistance (Devin, OpenAI Codex), reviewed by the author.")])

caps = {
 "c-boot": "QNX OS 8.0.0 guest booting in QEMU 10.0.13 (software emulation, 4 CPUs)",
 "c-status": "The gateway running on the guest reports sysname QNX, release 8.0.0, x86pc",
 "c-start": "Start a 2 mL dose at 360 mL/h, written to /dev/pump",
 "c-kill": "SIGKILL the controller: guardian respawns pumpd, recovered in 24.6 ms",
 "c-hang": "SIGSTOP the controller: 40 ms heartbeat timeout, replaced in 63.4 ms",
 "c-rogue": "Rogue FIFO 60 load on every CPU starves the controller; motor watchdog stops motion",
 "c-budget": "Same load under SCHED_SPORADIC (2 ms per 10 ms): the dose keeps going",
 "c-done": "DONE: exactly 2,000,000 nL delivered after 5 controller restarts",
}
cf = f("Inter-SemiBold.otf", 28)
for k, t in caps.items():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    tw = d.textlength(t, font=cf)
    x0 = (W - tw) / 2 - 24; y0 = H - 92
    d.rounded_rectangle([x0, y0, x0 + tw + 48, y0 + 60], radius=12, fill=(8, 12, 20, 225), outline=(94, 234, 212, 255), width=2)
    d.text((x0 + 24, y0 + 13), t, font=cf, fill=(236, 241, 247, 255))
    im.save(os.path.join(OUT, k + ".png"))
print("ok")
