"""Render the two original game scores. Requires NumPy and FFmpeg."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import wave
import numpy as np

RATE = 32000
TAU = 2 * np.pi
TIMBRES = {
    'strings': ([1,.70,.51,.30,.17,.12,.085,.05], .17, .19, .005),
    'cello': ([1,.62,.61,.35,.21,.12,.08], .13, .16, .003),
    'horn': ([1,.42,.30,.13,.079,.043], .15, .23, .002),
    'flute': ([1,.14,.032,.01], .08, .16, .006),
    'harp': ([1,.44,.24,.29,.10,.07], .008, .16, 0)
}
FIELD = [
    (50, [62,65,69], [74,77,None,76]), (46,[62,65,70],[74,None,72,70]),
    (53,[60,65,69],[69,72,77,79]), (48,[60,64,67],[76,None,72,None]),
    (43,[58,62,67],[74,77,79,81]), (46,[58,62,65],[82,None,81,77]),
    (45,[61,64,67],[76,79,76,73]), (50,[62,65,69],[74,None,None,None]),
    (46,[62,65,70],[82,81,77,74]), (43,[62,67,70],[79,None,77,74]),
    (48,[60,64,67],[76,79,84,82]), (53,[60,65,69],[81,None,77,None]),
    (46,[62,65,70],[82,81,77,74]), (43,[58,62,67],[79,77,74,70]),
    (45,[61,64,67],[73,76,79,73]), (50,[62,65,69],[74,None,None,None])
]
BATTLE = [
    (38,[57,62,65],[74,74,77,81]), (34,[58,62,65],[82,None,81,77]),
    (36,[60,64,67],[79,79,84,86]), (45,[61,64,69],[85,81,76,73]),
    (38,[57,62,65],[74,77,81,86]), (41,[57,60,65],[84,81,77,84]),
    (43,[58,62,67],[82,79,77,74]), (45,[61,64,69],[73,76,79,85]),
    (34,[58,62,65],[86,89,88,86]), (36,[60,64,67],[84,None,88,84]),
    (38,[57,62,65],[81,86,89,81]), (33,[57,61,64],[85,81,76,73]),
    (34,[58,62,65],[82,86,89,86]), (43,[58,62,67],[91,89,86,82]),
    (45,[57,61,64],[81,85,88,85]), (38,[57,62,65],[86,None,81,77])
]


def render(name, score, beat, battle, work):
    length = round(len(score)*4*beat*RATE)
    mix = np.zeros((length, 2))
    rng = np.random.default_rng(143)

    def add(instrument, pitch, start, duration, volume, pan):
        harmonics, attack, release, vibrato = TIMBRES[instrument]
        t = np.arange(round((duration + release)*RATE)) / RATE
        f = 440 * 2**((pitch-69)/12)
        tone = np.zeros(len(t))
        ensemble = [-.0028, .002, .0001] if instrument in ('strings','cello') else [0]
        for detune in ensemble:
            phase = TAU*f*(1+detune)*(t+vibrato*np.sin(TAU*5.15*t)/(TAU*5.15))
            for harmonic, strength in enumerate(harmonics, 1):
                offset = rng.uniform(0, TAU)
                tone += strength*np.sin(phase*harmonic+offset)/len(ensemble)
        envelope = np.minimum(t/attack, 1)*np.exp(-np.maximum(t-duration,0)*5/release)
        if instrument == 'harp':
            envelope *= np.exp(-t*3.6)
        sound = tone * envelope * volume
        at = (round(start*RATE)+np.arange(len(t))) % length
        mix[at, 0] += sound*np.sqrt((1-pan)*.5)
        mix[at, 1] += sound*np.sqrt((1+pan)*.5)

    def timpani(pitch,start,volume):
        t=np.arange(round(RATE*.71))/RATE
        f=440*2**((pitch-69)/12)
        tone=sum(np.sin(TAU*f*m*t)*np.exp(-t*d) for m,d in [(1,5),(1.48,12),(2.16,17)])
        tone*=volume*np.minimum(t/.012,1)
        mix[(round(start*RATE)+np.arange(len(t)))%length]+=tone[:,None]

    for bar,(bass,chord,melody) in enumerate(score):
        base=bar*4*beat
        add('cello',bass,base,3.95*beat,.12,-.26)
        for i,tone in enumerate(chord):
            add('strings',tone,base+i*.033,3.8*beat,.067,[-.66,.31,.64][i])
        for j,step in enumerate(range(8)):
            t=base+step*beat/2
            add('harp',chord[[0,1,2,1,0,2,1,2][j]]+(12 if j in (3,7) else 0),t,.35,.072,.49)
            if battle and j%2==0:
                add('cello',bass+(12 if j==4 else 0),t,beat*.53,.096,-.48)
        for i,pitch in enumerate(melody):
            if pitch is None:
                continue
            onset=base+i*beat
            duration=beat*(1.83 if i<3 and melody[i+1] is None else .89)
            add('horn' if battle or bar>=8 else 'flute',pitch,onset,duration,.14,-.11)
            if battle or bar>=8:
                add('strings',pitch+ (12 if pitch<78 else 0),onset+.03,duration,.073,.27)
        if battle or bar in (0,7,11,15):
            timpani(bass-12,base,.09 if battle else .047)
        if battle and bar%2:
            timpani(bass,base+3.5*beat,.064)
        if battle or bar>=8:
            add('horn',chord[1]-12,base+.12,3.4*beat,.060,-.42)

    dry=mix.copy()
    for delay,gain in [(67,.14),(119,.12),(173,.085),(233,.052),(311,.030)]:
        mix+=np.roll(dry[:,::-1],round(delay*RATE/1000),axis=0)*gain
    audio=np.tanh(mix*1.12)
    audio*=.91/max(.91,np.max(np.abs(audio)))
    path=Path(work)/'score.wav'
    with wave.open(str(path),'wb') as output:
        output.setparams((2,2,RATE,0,'NONE','not compressed'))
        output.writeframes((audio*32767).astype('<i2').tobytes())
    destination=Path(__file__).resolve().parents[1]/'music'/f'{name}.mp3'
    destination.parent.mkdir(exist_ok=True)
    run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),
         '-codec:a','libmp3lame','-b:a','80k',str(destination)],check=True)


if __name__=='__main__':
    with TemporaryDirectory() as tmp:
        render('isles',FIELD,.53,False,tmp)
        render('guardians',BATTLE,.43,True,tmp)

# Six pairs of themes. Pitch contour, harmony, tempo and percussion vary by island.
JOURNEYS = [
    (50, [0,5,7,0,3,5,7,0], [0,4,7,9,7,4,2,4], .51),
    (53, [0,9,5,7,0,2,5,7], [7,6,4,2,4,9,11,12], .58),
    (48, [0,5,3,7,10,5,7,0], [12,7,10,5,8,4,1,3], .64),
    (55, [0,4,5,0,7,2,5,0], [0,7,0,9,4,12,7,4], .41),
    (47, [0,3,8,6,0,10,8,0], [0,3,6,7,12,10,6,3], .52),
    (45, [0,8,3,10,0,8,10,0], [3,7,10,12,15,12,7,3], .53)
]
GUARDIANS = [
    (43, [0,3,5,7,0,8,5,0], [7,3,7,10,8,5,12,7], .43),
    (46, [0,8,3,7,0,6,10,0], [12,11,8,5,9,6,3,1], .38),
    (40, [0,5,1,6,0,8,7,0], [0,7,12,15,19,15,10,8], .48),
    (48, [0,9,2,7,3,5,1,0], [4,0,7,4,10,8,5,1], .36),
    (42, [0,1,6,5,0,3,8,0], [0,6,7,13,15,12,6,1], .45),
    (38, [0,3,5,8,1,6,7,0], [7,12,15,19,18,14,11,12], .39)
]


def island_score(root, changes, motif, battle):
    score=[]
    for i, change in enumerate(changes):
        bass=root+change
        minor=battle or i in (1,4,5)
        chord=[bass+12,bass+(15 if minor else 16),bass+19]
        lead=root+24
        steps=motif[i:]+motif[:i]
        melody=[lead+steps[0], lead+steps[1], lead+steps[3], lead+steps[5]]
        if not battle and i%2==1:
            melody[1]=None
        if i==7:
            melody=[lead+motif[1],None,lead+motif[0],None]
        score.append((bass,chord,melody))
    return score


if __name__=='__main__':
    with TemporaryDirectory() as tmp:
        for prefix, themes in [('island', JOURNEYS), ('boss', GUARDIANS)]:
            for i,(root,changes,motif,beat) in enumerate(themes):
                render(f'{prefix}-{i}',island_score(root,changes,motif,prefix=='boss'),beat,prefix=='boss',tmp)
