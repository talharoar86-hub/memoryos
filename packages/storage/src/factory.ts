import { LocalStorageProvider } from './local';
import { R2StorageProvider } from './r2';
import type { StorageProvider } from './types';

export interface StorageFactoryConfig {
  provider?: string;
  localBasePath?: string;
  r2?: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    endpoint: string;
  };
}

export function createStorageProvider(config: StorageFactoryConfig = {}): StorageProvider {
  const kind = (config.provider || process.env.STORAGE_PROVIDER || 'local').toLowerCase();
  if (kind === 'r2') {
    return new R2StorageProvider({
      accountId: config.r2?.accountId || process.env.R2_ACCOUNT_ID || '',
      accessKeyId: config.r2?.accessKeyId || process.env.R2_ACCESS_KEY_ID || '',
      secretAccessKey: config.r2?.secretAccessKey || process.env.R2_SECRET_ACCESS_KEY || '',
      bucket: config.r2?.bucket || process.env.R2_BUCKET || '',
      endpoint: config.r2?.endpoint || process.env.R2_ENDPOINT || '',
    });
  }
  const base = config.localBasePath || process.env.LOCAL_STORAGE_PATH || './temp/storage';
  return new LocalStorageProvider(base);
}
