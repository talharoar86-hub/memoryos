const fs = require('fs');
const file = 'd:/Memoral/services/api/src/services/import.ts';
let content = fs.readFileSync(file, 'utf-8');

// Find and replace the generateCandidatesWithAI call with runCandidateEngineV2
const oldProcess = `      // Generate memory candidates using AI
      await updateProcessingJobStatus(jobId, 'PROCESSING');
      console.log(\`[\${logPrefix}] Generating memory candidates using AI...\`);

      const candidatesWithScores = await generateCandidatesWithAI({
        relationshipId: imp[0].relationshipId,
        importId,
        messages: messagesForAI,
        participants: participantsForAI,
        analytics,
      });`;
const newProcess = `      // Generate memory candidates using Candidate Engine V2
      await updateProcessingJobStatus(jobId, 'PROCESSING');
      console.log(\`[\${logPrefix}] Running Candidate Engine V2...\`);

      // Store any media files extracted from the ZIP
      if (extracted.mediaEntries && extracted.mediaEntries.length > 0) {
        console.log(\`[\${logPrefix}] Storing \${extracted.mediaEntries.length} media files...\`);
        const mediaResult = await extractAndStoreMedia(importId, extracted.mediaEntries);
        console.log(\`[\${logPrefix}] Stored \${mediaResult.stored} media files (\${mediaResult.failed} failed)\`);
      }

      // Run the V2 candidate engine (chunking → adaptive target → AI → scoring → dedup → diversity)
      const engineResult = await runCandidateEngineV2(importId, imp[0].relationshipId, {
        maxMessagesPerChunk: 200,
        aiPromptVersion: 'memory-v1',
      });

      const candidatesWithScores = engineResult.candidateCount;`;

if (content.includes(oldProcess.substring(0, 100))) {
  content = content.replace(oldProcess, newProcess);
  console.log('OK: process method updated');
} else {
  console.log('WARN: old process code not found, trying partial match...');
  // Try a simpler replacement
  if (content.includes('generateCandidatesWithAI')) {
    console.log('Found generateCandidatesWithAI call');
  }
}

fs.writeFileSync(file, content);
console.log('Done');
