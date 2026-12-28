"""Render the chapter score with Python 3, NumPy and ffmpeg from the repo root."""
from pathlib import Path
import subprocess
import numpy as np

# Each digit is a scale degree (0 = tonic, 5 = octave). One slot per eighth.
# Two four-bar phrases, then a second pass with a change of instrumentation.
scores = {
    "title": (72, 62, "03420310", "0--35--- 6-53--2- 3---10-1 2-----.. 5--678-- 765-3--2 1-32--1- 0-----.."),
    "garden": (96, 62, "02130430", "235-6-53 2-10..12 3-53-21- 0---..01 2-35-656 7--653-- 5-23-21- 0---...."),
    "court": (64, 55, "03014310", "5-----32 3---.5-- 6--53--- 1-----.. 4---56-- 5-32---- 1--23-1- 0-------"),
    "home": (78, 60, "04213010", "2--10-.. 4---32-- 3--21-0- 1---.... 35--32-- 1-2-0--- 1--32-1- 0---...."),
    "trail": (104, 57, "03140320", "3-2-35-6 5--3.212 1-3-2-1- 4---..23 56-78-65 3---5-32 1--23-21 0----..."),
    "bridge": (84, 59, "01324010", "0-1--3-5 6--5.3-- 2-32-10- 2----... 4-45--67 5--32-1- 3---2-1- 0-----.."),
    "grave": (52, 57, "04021040", "3-----.. ..2-1--- 0------- ........ 5----4-- 2------- .1--0--- ........"),
    "ridge": (88, 55, "00231040", "0---.023 5--32--- 2-1-0-2- 3---.... 1--23--5 6-5-32-- 4---21-- 0----..."),
    "vault": (56, 50, "04031020", "0------- ...43--- .5----.. 3------- ..1-2--- 0-----.. 2--10--- ........"),
    "lamp": (68, 57, "01403210", "5---.32- 1-----.. 4---.54- 0------- 3--5--6- 2----1-- .3--2-1- 0-----.."),
    "battle": (136, 57, "00230410", "0-03.532 0-03.565 2-12-35- 3--2.10- 5-56-875 4-54-320 1-13.21- 0--30-.."),
    "guardian": (116, 50, "04002310", "5---03-5 4-24-35- 0--35-67 8--75--- 2-25.678 3---532- 1-31-20- 0----.03"),
    "pass": (76, 62, "03241030", "5--68--- 7-65--3- 2---35-6 4-----.. 1-23--5- 6-53--2- 3---1--- 0-------"),
}

rate = 24000
tau = 2 * np.pi


def render(name, bpm, tonic, bass, melody):
    rng = np.random.default_rng(831 + tonic + bpm)
    shadow = name in ("grave", "vault", "lamp", "ridge", "battle", "guardian", "bridge")
    scale = [0, 2, 3, 7, 10] if shadow else [0, 2, 4, 7, 9]
    fight = name in ("battle", "guardian")
    sparse = name in ("grave", "vault", "lamp")
    slot = 30 / bpm
    n = round(128 * slot * rate)
    mix = np.zeros((2, n))
    bars = melody.split()
    assert len(bars) == 8 and all(len(b) == 8 for b in bars)

    def play(at, degree, voice, gain, pan=0, length=1):
        f = 440 * 2 ** ((tonic + scale[degree % 5] + 12 * (degree // 5) - 69) / 12)
        t = np.arange(round(rate * length)) / rate
        phase = tau * f * t
        if voice == "flute":
            p = phase - .003 * f * (1 - np.exp(-38*t)) + .001 * f * np.sin(32*t) * np.minimum(t*2, 1)
            x = np.sin(p) + .21*np.sin(2*p) + .09*np.sin(3*p) + .025*rng.normal(size=len(t))
            x *= (1 - np.exp(-23*t)) * (1 + .06*np.sin(29*t)) * np.minimum((length-t)*8, 1)
        elif voice == "bow":
            x = sum(np.sin(phase*r + .38*np.sin(4*t+r))/r for r in (1, 1.005, 2, 3, 4))
            x *= np.sin(np.pi*t/length)**1.3
        elif voice == "drum":
            x = np.sin(tau*(f*t + 2.8*(1-np.exp(-40*t)))) * np.exp(-8*t)
            x += .35*rng.normal(size=len(t))*np.exp(-95*t)
        else:
            partials = (1, 2.71, 4.15, 6.8) if voice == "bell" else (1, 2.002, 3.01, 4.03, 5.06, 6.10)
            x = sum(np.sin(phase*r + .006*f*(1-np.exp(-55*t))) * np.exp(-t*(3+r)/length) / r**.78 for r in partials)
            x += .055*rng.normal(size=len(t))*np.exp(-95*t)
        x *= gain*rng.uniform(.89, 1.08)*np.minimum(t*300, 1)*np.minimum((length-t)*16, 1)
        start = round((at*slot + rng.uniform(-.009, .009))*rate) % n
        # Wrap releases over the downbeat so the loop carries its own tail.
        k = min(n-start, len(x))
        for channel, volume in zip(mix, (1-pan, 1+pan)):
            channel[start:start+k] += x[:k]*volume
            channel[:len(x)-k] += x[k:]*volume

    for bar in range(16):
        at = bar*8
        root = int(bass[bar % 8])-10
        play(at, root, "pluck", .64, -.08, 3)
        if bar >= 4 or shadow or name == "title":
            play(at-1, root, "bow", .19, .12, slot*11)
            play(at-1, root+3, "bow", .12, -.23, slot*10)
        if bar % 4 == 0 and not fight:
            play(at, 5 if bar % 8 == 0 else 3, "bell", .22, .35, 4)
        if fight or name == "ridge":
            for j in ([0, 3, 4, 6, 7] if fight else [0, 6]):
                play(at+j, -10 if j in (0, 4) else -7, "drum", .94 if j == 0 else .51, 0, .6)
        pattern = [0,3,5,3,7,5,3,5] if fight else [0,3,None,5,6,None,3,None]
        if sparse:
            pattern = [None,None,3,None,None,None,None,5]
        elif name in ("court", "pass", "home"):
            pattern = [None,3,5,None,None,7,None,None]
        for j, d in enumerate(pattern):
            if d is not None and (j or fight):
                play(at+j, root+d, "pluck", .35, -.3, .65 if fight else 2)
        for j, digit in enumerate(bars[bar % 8]):
            if not digit.isdigit():
                continue
            beats = 1
            while j+beats < 8 and bars[bar % 8][j+beats] == "-":
                beats += 1
            voice = "flute" if (bar < 8) != (name in ("home","vault","lamp","battle")) else "pluck"
            play(at+j, int(digit), voice, .48 if voice == "flute" else .73, .13,
                 beats*slot+.045 if voice == "flute" else 2.4)
            if bar >= 8 and beats >= 3:
                play(at+j+.08, int(digit)-5, "bow", .21, -.2, beats*slot+.4)
    # Diffuse stereo reflections with circular convolution.
    for channel in mix:
        t = np.arange(2*rate)/rate
        ir = rng.normal(size=len(t))*np.exp(-t*(2.3 if sparse else 4.2))*(t>.035)
        ir *= .35/np.linalg.norm(ir)
        channel += np.fft.irfft(np.fft.rfft(channel)*np.fft.rfft(ir, n), n)
    mix = np.tanh(mix*.55)
    mix *= min(.88/np.max(abs(mix)), .137/np.std(mix))
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(rate),"-ac","2","-i","-",
                    "-c:a","libopus","-b:a","96k",str(Path("public/music")/(name+".ogg"))],
                   input=mix.T.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    for key, args in scores.items():
        render(key, *args)
