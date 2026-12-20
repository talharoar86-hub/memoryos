import * as fs from 'fs';
import * as path from 'path';

export function loadPrompt(versionPath: string): string {
  const filePath = path.join(__dirname, '..', 'prompts', `${versionPath}.txt`);
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    throw new Error(`Failed to load prompt version: ${versionPath}. Error: ${(error as Error).message}`);
  }
}
