/**
 * Embedding generation using local HuggingFace model
 * Same approach as session-forager: all-MiniLM-L6-v2 via ONNX
 */

import { pipeline } from '@huggingface/transformers';

let _embedder = null;

async function getEmbedder() {
  if (_embedder) return _embedder;
  
  // First run downloads ~22MB model
  _embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    quantized: true,
  });
  
  return _embedder;
}

/**
 * Generate embedding for a text document
 * @param {string} text - Text to embed
 * @returns {Float32Array} 384-dimensional embedding vector
 */
export async function embed(text) {
  const embedder = await getEmbedder();
  
  // Truncate long documents (model max is ~256 tokens)
  const truncated = text.length > 2000 ? text.slice(0, 2000) : text;
  
  const output = await embedder(truncated, { pooling: 'mean', normalize: true });
  return output.data;
}

/**
 * Convert Float32Array embedding to Buffer for SQLite storage
 */
export function embeddingToBuffer(embedding) {
  return Buffer.from(embedding.buffer);
}

/**
 * Convert Buffer back to Float32Array for search
 */
export function bufferToEmbedding(buffer) {
  return new Float32Array(buffer.buffer, buffer.byteOffset, buffer.length / 4);
}

/**
 * Cosine similarity between two embeddings
 */
export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
