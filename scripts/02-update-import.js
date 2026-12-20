const fs = require('fs');
const file = 'd:/Memoral/services/api/src/services/import.ts';
let content = fs.readFileSync(file, 'utf-8');

// 1. Add imports for media, analytics, and candidate engine
const oldImport = `import { normalizeSenderKey, resolveNamesInText, type ParticipantIdentity, buildParticipantSnapshot } from '../services/identity';`;
const newImport = `import { normalizeSenderKey, resolveNamesInText, type ParticipantIdentity, buildParticipantSnapshot } from '../services/identity';
import { extractAndStoreMedia, getChatMediaForImport } from './media';
import { computeChatAnalytics } from './chatAnalyzer';
import { runCandidateEngineV2 } from './candidateEngine';`;

if (content.includes(oldImport)) {
  content = content.replace(oldImport, newImport);
  console.log('OK: imports added');
} else {
  console.log('WARN: old import not found');
}

// 2. Update ExtractedChatFile interface
content = content.replace(
  'interface ExtractedChatFile {\n  text: string;\n  filename: string;\n  mediaFileCount: number;\n}',
  'interface ExtractedChatFile {\n  text: string;\n  filename: string;\n  mediaFileCount: number;\n  mediaEntries: MediaExtractionEntry[];\n}'
);

// 3. Update extractChatFromZip to collect media entries
content = content.replace(
  'const stre',
  `const mediaEntries: MediaExtractionEntry[] = [];
  const stre`
);

// 4. Add media extraction inside the ZIP entry loop (after mediaFileCount++)
content = content.replace(
  `      mediaFileCount++;
    }`,
  `      mediaFileCount++;
    }

    // Collect media file entries for extraction
    if (isWhatsAppMediaFile(entry.path) && entry.type === 'File') {
      try {
        const entryData = await entry.buffer();
        mediaEntries.push({
          filename: path.basename(entry.path),
          buffer: entryData,
          size: entryData.length,
        });
      } catch (err) {
        console.error(\`[import] Failed to extract media: \${entry.path}\`, (err as Error).message);
      }
    }`
);

// 5. Update return statement in extractChatFromZip
content = content.replace(
  `  return {
    text: chatText,
    filename: chatFilename,
    mediaFileCount,
  };
}`,
  `  return {
    text: chatText,
    filename: chatFilename,
    mediaFileCount,
    mediaEntries,
  };
}`
);

fs.writeFileSync(file, content);
console.log('Done: import.ts updated with media extraction');
