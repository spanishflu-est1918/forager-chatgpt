/**
 * ChatGPT conversation indexer
 * Parses export, generates embeddings, stores in SQLite
 */

import { statSync } from 'fs';
import { parseChatGPTExport, buildChatGPTDocument, DEFAULT_EXPORT_PATH } from './chatgpt-parser.js';
import { upsertSession, getSessionMtime } from './db.js';
import { embed, embeddingToBuffer } from './embeddings.js';

/**
 * Index all ChatGPT conversations from export file
 * @param {Object} options
 * @param {string} options.exportPath - Path to conversations.json
 * @param {boolean} options.full - Re-index everything (ignore mtime)
 * @param {Function} options.onProgress - Progress callback
 */
export async function indexChatGPT({ exportPath = DEFAULT_EXPORT_PATH, full = false, onProgress } = {}) {
  // Get file mtime for change detection
  let fileMtime;
  try {
    fileMtime = statSync(exportPath).mtimeMs;
  } catch (err) {
    throw new Error(`Cannot read export file: ${exportPath}`);
  }

  // Parse conversations
  const conversations = parseChatGPTExport(exportPath);
  
  let indexed = 0;
  let skipped = 0;
  let errors = 0;
  const total = conversations.length;

  if (onProgress) onProgress({ type: 'start', total });

  for (const conv of conversations) {
    try {
      // Skip if already indexed and file hasn't changed
      if (!full) {
        const existingMtime = getSessionMtime(conv.sessionId);
        if (existingMtime !== null && existingMtime === fileMtime) {
          skipped++;
          if (onProgress) onProgress({ type: 'skip', sessionId: conv.sessionId, summary: conv.title });
          continue;
        }
      }

      // Build searchable document
      const document = buildChatGPTDocument(conv);
      
      if (!document.trim()) {
        skipped++;
        if (onProgress) onProgress({ type: 'skip', sessionId: conv.sessionId, summary: '(empty)' });
        continue;
      }

      // Generate embedding
      const embedding = await embed(document);

      // Store in database
      upsertSession({
        session_id: conv.sessionId,
        project_path: '',  // ChatGPT doesn't have projects
        git_branch: '',
        summary: conv.summary || '',
        first_prompt: conv.firstPrompt || '',
        document,
        embedding: embeddingToBuffer(embedding),
        created: conv.created || '',
        modified: conv.modified || '',
        message_count: conv.messageCount || 0,
        file_mtime: fileMtime,
        indexed_at: new Date().toISOString(),
      });

      indexed++;
      const label = conv.title || conv.firstPrompt?.slice(0, 60) || 'untitled';
      if (onProgress) {
        onProgress({ 
          type: 'indexed', 
          sessionId: conv.sessionId, 
          summary: label, 
          current: indexed + skipped, 
          total 
        });
      }
    } catch (err) {
      errors++;
      if (onProgress) {
        onProgress({ type: 'error', message: `Failed to index ${conv.sessionId}: ${err.message}` });
      }
    }
  }

  return { total, indexed, skipped, errors };
}
