import type { footing } from "../surfaces";
import { gain, useAudioSettings } from "./settings";
import type { BattleBeat } from "../../engine/battle";
import type { Replay } from "../../engine/game";
import {
  isThrust,
  isTwinAttack,
  impact,
  release,
  strikeMs,
  throwMs,
  projectile,
} from "../depth/replay";

type Cue =
  | ReturnType<typeof footing>
  | "alert"
  | "engage"
  | "twin"
  | "thrust"
  | "throw"
  | "pierce"
  | "slash"
  | "hit"
  | "guard"
  | "cast"
  | "fire"
  | "rock"
  | "swarm"
  | "thunder"
  | "magic"
  | "restore"
  | "item"
  | "poison"
  | "sleep"
  | "win"
  | "lose"
  | "flee"
  | "level";

function preparation(beat: BattleBeat): Cue {
  if (isTwinAttack(beat)) return "twin";
  if (isThrust(beat)) return "thrust";
  const { action } = beat;
  if (projectile(beat)) return "throw";
  if (action.startsWith("skill:")) return "cast";
  if (action.startsWith("item:")) return "item";
  switch (action) {
    case "guard":
    case "engage":
    case "poison":
    case "sleep":
      return action;
    default:
      return "slash";
  }
}

function contact(beat: BattleBeat): Cue | undefined {
  const { action, changes } = beat;
  if (beat.coop?.opening === false)
    return changes.some((c) => c.delta < 0) ? "hit" : undefined;
  switch (projectile(beat)) {
    case "poison":
    case "thorn":
      return "poison";
    case "powder":
    case "seal":
      return "magic";
    case "stone":
      return "hit";
    case "star":
    case "dart":
    case "weapon":
      return "pierce";
  }
  if (!changes.length || action === "poison") return;
  if (action.startsWith("item:"))
    return changes.some((c) => c.delta < 0) ? "hit" : "restore";
  if (!action.startsWith("skill:")) return "hit";
  if (/^skill:mrs-[34]-/.test(action)) return "restore";
  if (/^skill:mrs-1-(19|2[0-5])$/.test(action)) return "fire";
  switch (action) {
    case "skill:mrs-1-29":
    case "skill:mrs-1-54":
      return "rock";
    case "skill:mrs-1-44":
      return "swarm";
    case "skill:mrs-1-26":
      return "thunder";
    default:
      return "magic";
  }
}

// Called once per animation frame. A multi-target beat has one impact.
export function soundTrack(
  replay: Replay,
  play: (cue: Cue, weapon?: string) => void,
) {
  let current: BattleBeat | undefined;
  let struck = false,
    ended = false;
  function finish() {
    if (ended || !replay.outcome) return;
    ended = true;
    play(replay.outcome);
    if (replay.rewards?.growth.length) play("level");
  }
  return {
    tick(beat: BattleBeat | undefined, t: number) {
      if (!beat) return finish();
      if (beat !== current) {
        current = beat;
        struck = false;
        if (beat.coop?.opening !== false)
          play(preparation(beat), beat.thrownWeapon ?? beat.weapon);
      }
      if (t >= impact && !struck) {
        struck = true;
        const cue = contact(beat);
        if (cue) play(cue, beat.thrownWeapon ?? beat.weapon);
      }
    },
    // With motion disabled avoid layering an entire round at once.
    instant() {
      const action = replay.beats[0];
      if (action)
        play(
          contact(action) ?? preparation(action),
          action.thrownWeapon ?? action.weapon,
        );
      finish();
    },
  };
}

function isFootstep(cue: Cue): cue is ReturnType<typeof footing> {
  return ["stone", "cavern", "grass", "planks", "carpet"].includes(cue);
}

function synthesizer(ctx: AudioContext, output: GainNode) {
  const air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = air.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  let left = false;
  return (cue: Cue, weapon?: string) => {
    const now = ctx.currentTime;
    const walking = isFootstep(cue);
    // Short pitched transients and filtered noise share an attack/decay envelope.
    function layer(
      kind: "noise" | "sine" | "triangle" | "sawtooth",
      from: number,
      to: number,
      duration: number,
      volume: number,
      delay = 0,
      rise = 0.004,
    ) {
      const start = now + delay,
        end = start + duration;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + rise);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      gain.connect(output);
      const source =
        kind === "noise" ? ctx.createBufferSource() : ctx.createOscillator();
      let hz: AudioParam;
      if ("buffer" in source) {
        source.buffer = air;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.85;
        hz = filter.frequency;
        source.connect(filter).connect(gain);
      } else {
        source.type = kind as OscillatorType;
        hz = source.frequency;
        source.connect(gain);
      }
      hz.setValueAtTime(from, start);
      hz.exponentialRampToValueAtTime(to, end);
      if ("buffer" in source && walking)
        source.start(start, Math.random() * 0.45);
      else source.start(start);
      source.stop(end);
    }
    function metal(f: number, delay = 0) {
      layer("sine", f, f * 0.98, 0.45, 0.105, delay);
      layer("sine", f * 2.62, f * 2.6, 0.27, 0.048, delay);
      layer("noise", 5200, 2000, 0.095, 0.28, delay);
    }
    function thud(delay = 0) {
      layer("triangle", 215, 45, 0.31, 0.45, delay);
      layer("noise", 1700, 150, 0.22, 0.62, delay);
    }
    if (walking) {
      left = !left;
      const weight = (left ? 1 : 0.9) * (0.92 + Math.random() * 0.16);
      const pitch = (left ? 0.97 : 1.03) * (0.96 + Math.random() * 0.08);
      const toe = 0.049 + Math.random() * 0.028;
      function rub(
        hz: number,
        duration: number,
        volume: number,
        delay = 0,
        rise = 0.003,
      ) {
        layer(
          "noise",
          hz * pitch,
          hz * 0.56,
          duration,
          volume * weight,
          delay,
          rise,
        );
      }
      // Heel loading, then the rolling sole. Cloth suppresses the attack.
      const padded = cue === "carpet";
      rub(190, 0.19, padded ? 0.39 : 0.63, 0, padded ? 0.024 : 0.009);
      rub(290, 0.145, padded ? 0.15 : 0.26, toe, 0.013);
      switch (cue) {
        case "carpet":
          rub(620, 0.19, 0.095, 0.016, 0.035);
          rub(1050, 0.16, 0.044, toe, 0.03);
          break;
        case "grass":
          rub(2150, 0.22, 0.15, 0, 0.026);
          for (let i = 0; i < 9; i++)
            rub(
              2900 + Math.random() * 4300,
              0.035 + Math.random() * 0.055,
              0.035 + Math.random() * 0.067,
              Math.random() * 0.129,
              0.004,
            );
          rub(1460, 0.18, 0.12, toe, 0.025);
          break;
        case "planks":
          rub(1250, 0.09, 0.32);
          for (const [hz, vol] of [
            [137, 0.105],
            [268, 0.065],
            [459, 0.033],
          ]) {
            layer(
              "sine",
              hz * pitch,
              hz * pitch * 0.99,
              0.265,
              vol * weight,
              0,
              0.003,
            );
            layer(
              "sine",
              hz * pitch,
              hz * pitch * 0.99,
              0.14,
              vol * weight * 0.44,
              toe,
            );
          }
          rub(860, 0.12, 0.14, toe);
          break;
        case "stone":
        case "cavern":
          rub(760, 0.098, 0.56);
          rub(3800, 0.046, 0.28);
          rub(1860, 0.088, 0.215, toe);
          rub(4600, 0.129, 0.071, toe + 0.012, 0.014);
          if (cue === "cavern") {
            rub(930, 0.35, 0.21, 0.081);
            rub(660, 0.38, 0.108, 0.134);
          }
      }
      return;
    }
    const wood = weapon === "blade",
      heavy = weapon === "钨龙剑";

    if (weapon && (cue === "hit" || cue === "pierce" || cue === "magic")) {
      thud();
      if (wood) {
        layer("noise", 1800, 430, 0.095, 0.43);
        layer("sine", 540, 330, 0.13, 0.23);
        layer("sine", 870, 760, 0.085, 0.11, 0.014);
      } else {
        metal(heavy ? 510 : 1280);
        if (heavy) {
          layer("sine", 127, 39, 0.55, 0.39);
          metal(763, 0.048);
        }
      }
      if (cue === "pierce") layer("noise", wood ? 2400 : 7200, 470, 0.12, 0.62);
      if (cue === "magic") layer("triangle", 1320, 170, 0.45, 0.19);
      return;
    }
    switch (cue) {
      case "alert":
        layer("triangle", 370, 105, 0.45, 0.25);
        metal(625);
        break;
      case "engage":
        layer("noise", 410, 5800, 0.4, 0.47, 0, 0.11);
        metal(980, 0.12);
        break;
      case "twin": {
        const launch = (release * strikeMs) / 1000;
        layer("noise", 4200, 590, 0.14, 0.46, launch, 0.025);
        layer("noise", 6900, 970, 0.13, 0.51, launch + 0.064, 0.024);
        break;
      }
      case "thrust": {
        const launch = (release * strikeMs) / 1000;
        if (wood || heavy) {
          layer(
            "noise",
            heavy ? 1600 : 980,
            heavy ? 180 : 350,
            0.21,
            0.61,
            launch,
            0.05,
          );
          if (heavy) layer("triangle", 320, 64, 0.26, 0.21, launch);
          break;
        }
        layer("noise", 1800, 5800, 0.15, 0.46, launch, 0.059);
        layer("triangle", 970, 270, 0.12, 0.07, launch + 0.04);
        break;
      }
      case "throw": {
        const launch = (release * throwMs) / 1000;
        layer("noise", 450, 2400, launch, 0.25, 0, 0.075);
        layer(
          "noise",
          wood ? 1750 : heavy ? 3100 : 6300,
          480,
          0.16,
          0.78,
          launch,
          0.012,
        );
        if (wood) break;
        if (heavy) metal(440, launch);
        layer("triangle", 1500, 260, 0.13, 0.09, launch);
        break;
      }
      case "pierce":
        layer("noise", 7200, 950, 0.085, 0.76);
        layer("sine", 155, 43, 0.28, 0.48, 0.008);
        thud(0.012);
        metal(985, 0.026);
        break;
      case "slash":
        layer("noise", 5300, 380, 0.27, 0.5, 0, 0.096);
        break;
      case "hit":
        thud();
        metal(1430);
        break;
      case "guard":
        metal(590);
        metal(820, 0.066);
        thud();
        break;
      case "cast":
        layer("noise", 480, 4300, 0.52, 0.29, 0, 0.24);
        layer("sine", 240, 1120, 0.46, 0.095, 0, 0.21);
        break;
      case "magic":
        metal(1180);
        layer("triangle", 760, 82, 0.43, 0.23);
        layer("noise", 3600, 460, 0.42, 0.4);
        break;
      case "fire":
        layer("noise", 2300, 160, 0.69, 0.75, 0, 0.045);
        thud();
        break;
      case "rock":
        thud();
        thud(0.095);
        layer("noise", 840, 180, 0.55, 0.67, 0.12);
        break;
      case "swarm":
        for (const f of [157, 169, 184])
          layer("sawtooth", f, f * 1.9, 0.54, 0.055, 0, 0.105);
        layer("noise", 2900, 700, 0.36, 0.35);
        break;
      case "thunder":
        layer("noise", 6600, 220, 0.57, 0.8);
        thud(0.03);
        thud(0.17);
        break;
      case "item":
        layer("triangle", 320, 820, 0.13, 0.2);
        layer("sine", 430, 1160, 0.15, 0.16, 0.08);
        break;
      case "restore":
        layer("sine", 520, 1060, 0.6, 0.15, 0, 0.085);
        metal(1310, 0.08);
        break;
      case "poison":
        layer("triangle", 420, 88, 0.3, 0.19);
        layer("sine", 309, 90, 0.26, 0.15, 0.08);
        break;
      case "sleep":
        layer("noise", 1300, 350, 0.43, 0.18, 0, 0.1);
        break;
      case "flee":
        layer("noise", 2300, 280, 0.44, 0.44, 0, 0.05);
        break;
      case "win":
        metal(825);
        layer("sine", 410, 825, 0.52, 0.14, 0, 0.06);
        break;
      case "level":
        metal(1660, 0.31);
        layer("sine", 650, 1640, 0.53, 0.11, 0.23, 0.1);
        break;
      case "lose":
        layer("triangle", 261, 49, 0.86, 0.24);
        layer("noise", 1000, 180, 0.71, 0.31);
        break;
    }
  };
}

export function battleAudio() {
  let ctx: AudioContext | undefined;
  let unsubscribe: (() => void) | undefined;
  let emit: ReturnType<typeof synthesizer> | undefined;
  return {
    play(cue: Cue, weapon?: string) {
      if (typeof AudioContext === "undefined") return;
      try {
        ctx ??= new AudioContext({ latencyHint: "interactive" });
        if (ctx.state === "suspended") void ctx.resume().catch(() => {});
        if (!emit) {
          const output = ctx.createGain();
          const update = () => {
            output.gain.value =
              0.65 * gain(useAudioSettings.getState().effects);
          };
          update();
          unsubscribe = useAudioSettings.subscribe(update);
          output.connect(ctx.destination);
          emit = synthesizer(ctx, output);
        }
        emit(cue, weapon);
      } catch (error) {
        console.warn("战斗音效不可用", error);
      }
    },
    dispose() {
      unsubscribe?.();
      void ctx?.close();
    },
  };
}
