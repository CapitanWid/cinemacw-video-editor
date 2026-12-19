import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import type { WhisperOptions } from '../src/types/editor';

function unpackAsarPath(p: string): string {
  return p.replace('app.asar', 'app.asar.unpacked');
}

export function getFfmpegPath(): string {
  if (ffmpegStatic) {
    const resolved = app.isPackaged ? unpackAsarPath(ffmpegStatic) : ffmpegStatic;
    if (fs.existsSync(resolved)) return resolved;
  }
  return 'ffmpeg';
}

export function getFfprobePath(): string {
  if (ffprobeStatic?.path) {
    const resolved = app.isPackaged ? unpackAsarPath(ffprobeStatic.path) : ffprobeStatic.path;
    if (fs.existsSync(resolved)) return resolved;
  }
  return 'ffprobe';
}

export function getWhisperCommand(
  filePath: string,
  model: WhisperOptions['model'],
  language: WhisperOptions['language']
): { command: string; args: string[] } {
  const packagedExe = path.join(process.resourcesPath, 'whisper', 'transcribe_whisper.exe');
  if (app.isPackaged && fs.existsSync(packagedExe)) {
    return {
      command: packagedExe,
      args: ['--input', filePath, '--model', model, '--language', language],
    };
  }

  const localExe = path.join(
    __dirname,
    '..',
    '..',
    'dist-whisper',
    'transcribe_whisper',
    'transcribe_whisper.exe'
  );
  if (!app.isPackaged && fs.existsSync(localExe)) {
    return {
      command: localExe,
      args: ['--input', filePath, '--model', model, '--language', language],
    };
  }

  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, 'scripts', 'transcribe_whisper.py')
    : path.join(__dirname, '..', '..', 'scripts', 'transcribe_whisper.py');

  return {
    command: 'python',
    args: [scriptPath, '--input', filePath, '--model', model, '--language', language],
  };
}
