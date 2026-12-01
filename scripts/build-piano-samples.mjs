// お手本のピアノの音を作る：Salamander Grand Piano V3（Alexander Holm、CC BY 3.0）の flac から、
// アプリで鳴らす短い mp3 と manifest.json を作る。読譜トレーナーと同じ録音・同じ版を使う。
//   node scripts/build-piano-samples.mjs <flac を落としたフォルダ>
// 元の音源はリポジトリに入れない。必要なファイル（強さ 8 の層だけ）を次の場所から取る：
//   https://github.com/sfzinstruments/SalamanderGrandPiano/tree/<SOURCE_REVISION>/Samples
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_REVISION = '3382bf9496bba2486f5ab0de55a264d1dfc38404';
const SRC = process.argv[2];
if (!SRC) { console.error('使い方: node scripts/build-piano-samples.mjs <flac のフォルダ>'); process.exit(1); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'sounds', 'piano');
mkdirSync(OUT, { recursive: true });

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// 短3度ごとに録音されている音のうち、声域（MIDI 36〜84）を前後に少し余らせて覆う分
const MIDIS = Array.from({ length: 19 }, (_, i) => 33 + i * 3);
const LAYER = 8; // 中くらいの強さ。お手本は強弱をつけない
const FADE = 0.25;
const lengthOf = (midi) => (midi < 48 ? 6 : midi < 72 ? 5 : 3.5); // 秒。高い音ほど早く減衰する

const sha = (b) => createHash('sha256').update(b).digest('hex');
const files = MIDIS.map((midi) => {
  const sourceFile = `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}v${LAYER}.flac`;
  const src = join(SRC, sourceFile);
  const file = `${midi}.mp3`;
  const len = lengthOf(midi);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src,
    '-af', `atrim=0:${len},afade=t=out:st=${len - FADE}:d=${FADE}`,
    '-ac', '1', '-ar', '44100', '-b:a', '80k', join(OUT, file)]);
  const out = readFileSync(join(OUT, file));
  return { midi, sourceFile, sourceSha256: sha(readFileSync(src)), file, bytes: out.length, sha256: sha(out) };
});
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify({ source: 'Salamander Grand Piano V3 (Alexander Holm)', sourceRevision: SOURCE_REVISION, license: 'CC-BY-3.0', layer: LAYER, sampleRate: 44100, files }, null, 2)}\n`);
console.log(`${files.length} files, ${(files.reduce((s, f) => s + f.bytes, 0) / 1e6).toFixed(2)} MB → ${OUT}`);
