const fs = require('fs');
const file = 'd:/Memoral/services/api/src/services/import.ts';
let content = fs.readFileSync(file, 'utf-8');

const oldImp = "import { normalizeSenderKey, resolveNamesInText, type ParticipantIdentity, buildParticipantSnapshot } from '../services/identity';";
const newImp = `import { normalizeSenderKey, resolveNamesInText, type ParticipantIdentity, buildParticipantSnapshot } from '../services/identity';
import { extractAndStoreMedia, getMediaTypeFromFilename, isWhatsAppMediaFile } from './media';
import { computeChatAnalytics } from './chatAnalyzer';`;

if (content.includes(oldImp)) {
  content = content.replace(oldImp, newImp);
  console.log('OK: imports added');
} else {
  console.log('WARN: old import not found');
}

fs.writeFileSync(file, content);
