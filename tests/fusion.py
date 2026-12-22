"""Feed a manual clock and qualified beam edges to the unmodified Fusion code."""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vendor/toxic-game"))

from toxic_game.config import load_app_config
from toxic_game.engine.arcade import build_idle_frame
from toxic_game.engine.button_manager import ButtonPresses
from toxic_game.engine.pong import PongManager
from toxic_game.engine.presence import HeldStates
from toxic_game.hw.led_output import SimLedOutput
from toxic_game.hw.sfx import RecordingSfxPlayer

config = load_app_config()
output = SimLedOutput()
sound = RecordingSfxPlayer()
now = 0
edge = None

def record(phase, snapshot=None):
    row = dict(phase=phase, frame=sum(map(list, output.frames[-1]), []), cues=sound.events[:])
    sound.events.clear()
    if snapshot:
        row.update(lives=[snapshot.lives_p1, snapshot.lives_p2], head=snapshot.ball_index,
                   target=snapshot.to_player-1, good=snapshot.good_count,
                   perfect=snapshot.perfect_count, ball=snapshot.ball_color)
    print(json.dumps(row))

def sleep(seconds):
    record("score" if seconds == .75 else "applause")

for timeline in json.load(sys.stdin):
    if timeline[0][0] == -1:
        for phase in timeline[0][1:]:
            output.write_frame(build_idle_frame(strip_len=config.led.active_count,
                                                led=config.led, phase_ms=phase))
            record("idle")
        continue
    now = 0
    game = PongManager(
        button_manager=SimpleNamespace(poll=lambda: ButtonPresses(edge == 0, edge == 1),
                                       held_states=lambda: HeldStates(True, True)),
        led_output=output, led=config.led, windows=config.gameplay.judgement_windows_ms,
        pong=config.pong, runtime=config.runtime, sfx=sound,
        clock_ms=lambda: now, sleep=sleep)
    game.start()
    for now, edge in timeline:
        snapshot = game.tick()
        record(snapshot.state, snapshot)
        if snapshot.game_over:
            game._run_end_sequence()
            break
