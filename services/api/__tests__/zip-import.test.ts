import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as unzipper from 'unzipper';

describe('ZIP Import Pipeline', () => {
  const fixturesDir = path.join(__dirname, '../../../temp/storage/imports/imports/b0f6f8d0-abda-4b7d-a084-3b4dde5b3a1f');

  it('should inspect real ZIP contents safely', async () => {
    const zipPath = path.join(fixturesDir, '31bbfcfb-b90d-4c7e-80d7-7a5c74829435.zip');
    if (!fs.existsSync(zipPath)) {
      console.log('ZIP fixture not found, skipping');
      return;
    }

    const buffer = fs.readFileSync(zipPath);
    const entries: { path: string; size: number; type: string }[] = [];

    const stream = require('stream');
    const bufferStream = new stream.PassThrough();
    bufferStream.end(buffer);

    await new Promise<void>((resolve, reject) => {
      bufferStream.pipe(unzipper.Parse())
        .on('entry', (entry: any) => {
          entries.push({ path: entry.path, size: entry.size || 0, type: entry.type });
          entry.autodrain();
        })
        .on('close', () => resolve())
        .on('error', (err: Error) => reject(err));
    });

    expect(entries.length).toBeGreaterThan(0);
    const txtFiles = entries.filter(e => e.type === 'File' && e.path.toLowerCase().endsWith('.txt'));
    expect(txtFiles.length).toBeGreaterThan(0);
  });

  it('should detect empty chat file in ZIP', async () => {
    const zipPath = path.join(fixturesDir, '31bbfcfb-b90d-4c7e-80d7-7a5c74829435.zip');
    if (!fs.existsSync(zipPath)) {
      console.log('ZIP fixture not found, skipping');
      return;
    }

    const buffer = fs.readFileSync(zipPath);
    const entries: { path: string; size: number; type: string }[] = [];

    const stream = require('stream');
    const bufferStream = new stream.PassThrough();
    bufferStream.end(buffer);

    await new Promise<void>((resolve, reject) => {
      bufferStream.pipe(unzipper.Parse())
        .on('entry', (entry: any) => {
          entries.push({ path: entry.path, size: entry.size || 0, type: entry.type });
          entry.autodrain();
        })
        .on('close', () => resolve())
        .on('error', (err: Error) => reject(err));
    });

    const txtFiles = entries.filter(e => e.type === 'File' && e.path.toLowerCase().endsWith('.txt'));
    const chatFile = txtFiles[0];
    expect(chatFile).toBeDefined();
    expect(chatFile.size).toBe(0);
  });
});
