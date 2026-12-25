// The score plays in the browser's audio engine. Load the engine only when asked.
const runtimeUrl = 'https://esm.sh/@strudel/web@1.4.0/web.mjs';
const soundfontsUrl = 'https://esm.sh/@strudel/soundfonts@1.4.0/fontloader.mjs';
// The score uses only these sounds. Register their URLs without loading whole banks.
const fieldRecordings = 'https://cdn.jsdelivr.net/gh/tidalcycles/Dirt-Samples@master/';
const field = {
  wind: fieldRecordings + 'wind/000_wind1.wav',
  insect: fieldRecordings + 'insect/000_everglades_conehead.wav',
};
const drumBank = 'https://cdn.jsdelivr.net/gh/ritchse/tidal-drum-machines@main/machines/RolandTR909/';
const drumFiles = {
  bd: 'rolandtr909-bd/Bassdrum-01.wav',
  cp: 'rolandtr909-cp/Clap.wav',
  hh: 'rolandtr909-hh/hh01.wav',
  ht: 'rolandtr909-ht/Tom H.wav',
  lt: 'rolandtr909-lt/Tom L.wav',
  mt: 'rolandtr909-mt/Tom M.wav',
  oh: 'rolandtr909-oh/Hat Open.wav',
  rim: 'rolandtr909-rim/Rimhot.wav',
  sd: 'rolandtr909-sd/naredrum.wav',
};
const drums = Object.fromEntries(
  Object.entries(drumFiles).flatMap(([name, file]) => [
    [name, encodeURI(drumBank + file)],
    [`RolandTR909_${name}`, encodeURI(drumBank + file)],
  ]),
);
let context, setup, engine, output, generation = 0, loadedScore;

export function unlockForestAudio() {
  try {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    context ??= new Context();
    return context.resume();
  } catch (error) {
    return Promise.reject(error);
  }
}

function prepare() {
  setup ??= Promise.all([import(runtimeUrl), import(soundfontsUrl)])
    .then(async ([strudel, fonts]) => {
      engine = await strudel.initStrudel({
        audioContext: context,
        prebake: async () => {
          fonts.registerSoundfonts();
          await strudel.samples({ ...drums, ...field });
          // Let the first wind and insect events begin on time on a cold cache.
          await Promise.allSettled(
            Object.entries({ ...field, lt: drums.lt }).map(([name, url]) =>
              strudel.loadBuffer(url, context, name),
            ),
          );
        },
      });
      await strudel.initAudio({ maxPolyphony: 48 });
      output = strudel.getSuperdoughAudioController().output.destinationGain;
      return engine;
    })
    .catch(error => {
      setup = undefined;
      throw error;
    });
  return setup;
}

export async function playForest(source, muted) {
  const started = ++generation;
  const [player] = await Promise.all([prepare(), unlockForestAudio()]);
  if (started !== generation) return false;
  if (loadedScore !== source) {
    const response = await fetch(source);
    if (!response.ok) throw new Error('Score unavailable');
    const code = await response.text();
    if (started !== generation) return false;
    if (!(await player.evaluate(code, false))) throw new Error('Score could not be evaluated');
    loadedScore = source;
  }
  if (started !== generation) return false;
  muteForest(muted);
  await player.start();
  return true;
}

export function muteForest(muted) {
  if (!output) return;
  const gain = muted ? 0 : .48;
  output.gain.setTargetAtTime(gain, context.currentTime, .025);
}

export function pauseForest() {
  generation++;
  muteForest(true);
  engine?.pause();
}

export function stopForest() {
  generation++;
  muteForest(true);
  engine?.stop();
}
