/**
 * Semantic search over indexed ChatGPT conversations
 */

import { getAllSessions } from './db.js';
import { embed, bufferToEmbedding, cosineSimilarity } from './embeddings.js';

/**
 * Search conversations by semantic similarity
 * @param {string} query - Search query
 * @param {number} limit - Max results to return
 * @returns {Array} Ranked results with scores
 */
export async function search(query, limit = 5) {
  // Embed the query
  const queryEmbedding = await embed(query);
  
  // Get all sessions
  const sessions = getAllSessions();
  
  // Score each session
  const scored = sessions
    .map(session => {
      const sessionEmbedding = bufferToEmbedding(session.embedding);
      const score = cosineSimilarity(queryEmbedding, sessionEmbedding);
      return { ...session, score };
    })
    .filter(s => s.score > 0.3)  // Filter low-relevance results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(s => ({
    sessionId: s.session_id,
    score: s.score,
    title: s.summary || s.first_prompt?.slice(0, 60) || 'Untitled',
    firstPrompt: s.first_prompt,
    created: s.created,
    modified: s.modified,
    messageCount: s.message_count,
  }));
}
