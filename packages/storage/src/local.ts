import * as fs from 'fs';
import * as path from 'path';
import { isInsideRoot, resolveContainedPath } from './containment';
import { StorageProvider, UploadedFile, StorageObject } from './types';

export class LocalStorageProvider implements StorageProvider {
  private basePath: string;

  constructor(basePath: string) {
    this.basePath = path.resolve(basePath);
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
  }

  private resolveKey(key: string): string | null {
    return resolveContainedPath(this.basePath, key);
  }

  private realRoot(): string {
    return fs.realpathSync(this.basePath);
  }

  /** Walk up to the nearest existing directory and refuse roots that realpath outside. */
  private directoryStaysInsideRoot(dir: string): boolean {
    let existing = dir;
    while (!fs.existsSync(existing)) {
      const parent = path.dirname(existing);
      if (parent === existing) return false;
      existing = parent;
    }
    try {
      const realExisting = fs.realpathSync(existing);
      const root = this.realRoot();
      return path.resolve(realExisting) === path.resolve(root) || isInsideRoot(root, realExisting);
    } catch {
      return false;
    }
  }

  /** Readable file strictly inside the storage root. Symlinks are refused. */
  private resolveReadableFile(key: string): string | null {
    const fullPath = this.resolveKey(key);
    if (!fullPath || !fs.existsSync(fullPath)) return null;
    try {
      const stat = fs.lstatSync(fullPath);
      if (!stat.isFile() || stat.isSymbolicLink()) return null;
      const realFile = fs.realpathSync(fullPath);
      if (!isInsideRoot(this.realRoot(), realFile)) return null;
      return realFile;
    } catch {
      return null;
    }
  }

  async upload(file: UploadedFile, key: string): Promise<StorageObject> {
    const fullPath = this.resolveKey(key);
    if (!fullPath) {
      throw new Error('Invalid storage key');
    }
    const dir = path.dirname(fullPath);
    if (!this.directoryStaysInsideRoot(dir)) {
      throw new Error('Invalid storage key');
    }
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!this.directoryStaysInsideRoot(dir)) {
      throw new Error('Invalid storage key');
    }
    fs.writeFileSync(fullPath, file.buffer);
    return {
      key,
      filename: file.filename,
      mimeType: file.mimeType,
      size: file.size,
      provider: 'local',
    };
  }

  async put(file: UploadedFile, key: string): Promise<StorageObject> {
    return this.upload(file, key);
  }

  async retrieve(key: string): Promise<Buffer | null> {
    const fullPath = this.resolveReadableFile(key);
    if (!fullPath) return null;
    return fs.readFileSync(fullPath);
  }

  async get(key: string): Promise<Buffer | null> {
    return this.retrieve(key);
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolveReadableFile(key);
    if (!fullPath) return;
    fs.unlinkSync(fullPath);
  }

  async exists(key: string): Promise<boolean> {
    return this.resolveReadableFile(key) !== null;
  }

  getPublicUrl(_key: string): string | null {
    return null;
  }

  async getSignedUrl(_key: string, _expiresInSeconds?: number): Promise<string | null> {
    return null;
  }
}
