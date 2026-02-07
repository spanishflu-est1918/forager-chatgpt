/**
 * ChatGPT Export Parser
 * 
 * Parses the conversations.json file from ChatGPT data export.
 * Export: ChatGPT Settings → Data Controls → Export Data
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const MAX_USER_MESSAGES = 8;
const MAX_MESSAGE_LENGTH = 300;

// Default location for ChatGPT exports
const DEFAULT_EXPORT_PATH = join(homedir(), '.chatgpt', 'conversations.json');

/**
 * Extract messages from ChatGPT's nested mapping structure
 * ChatGPT uses a tree structure where each message has a parent pointer
 */
function extractMessagesFromMapping(mapping) {
  if (!mapping) return [];

  const messages = [];
  const nodes = Object.values(mapping);

  // Build parent-child relationships
  const childMap = new Map();
  for (const node of nodes) {
    if (node.parent) {
      if (!childMap.has(node.parent)) childMap.set(node.parent, []);
      childMap.get(node.parent).push(node.id);
    }
  }

  // Find root (node with no parent or parent not in mapping)
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  let root = nodes.find(n => !n.parent || !nodeMap.has(n.parent));
  if (!root) return [];

  // DFS to extract messages in order
  const visited = new Set();
  const stack = [root.id];

  while (stack.length > 0) {
    const nodeId = stack.pop();
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = nodeMap.get(nodeId);
    if (!node) continue;

    // Extract message if present
    if (node.message?.content?.parts?.length > 0) {
      const role = node.message.author?.role;
      const content = node.message.content.parts.join('\n');
      
      if (role && content && role !== 'system') {
        messages.push({
          role,
          content,
          timestamp: node.message.create_time,
        });
      }
    }

    // Add children to stack (reverse order to maintain sequence)
    const children = childMap.get(nodeId) || [];
    for (let i = children.length - 1; i >= 0; i--) {
      stack.push(children[i]);
    }
  }

  // Sort by timestamp if available
  messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  return messages;
}

/**
 * Parse a single ChatGPT conversation into forager-compatible format
 */
function parseConversation(conv) {
  const messages = extractMessagesFromMapping(conv.mapping);
  const userMessages = messages
    .filter(m => m.role === 'user')
    .slice(0, MAX_USER_MESSAGES)
    .map(m => m.content.length > MAX_MESSAGE_LENGTH 
      ? m.content.slice(0, MAX_MESSAGE_LENGTH) + '...' 
      : m.content
    );

  const firstUserMessage = messages.find(m => m.role === 'user');

  return {
    sessionId: `chatgpt-${conv.id}`,
    title: conv.title || 'Untitled',
    summary: conv.title || '',
    firstPrompt: firstUserMessage?.content?.slice(0, 500) || '',
    created: conv.create_time 
      ? new Date(conv.create_time * 1000).toISOString() 
      : '',
    modified: conv.update_time 
      ? new Date(conv.update_time * 1000).toISOString() 
      : '',
    messageCount: messages.length,
    userMessages,
    source: 'chatgpt',
  };
}

/**
 * Parse ChatGPT export file
 * @param {string} exportPath - Path to conversations.json
 * @returns {Array} Array of parsed conversations
 */
export function parseChatGPTExport(exportPath = DEFAULT_EXPORT_PATH) {
  if (!existsSync(exportPath)) {
    throw new Error(`ChatGPT export not found at: ${exportPath}\n` +
      `Export your data from: ChatGPT → Settings → Data Controls → Export Data\n` +
      `Then place conversations.json at ${DEFAULT_EXPORT_PATH}`);
  }

  let data;
  try {
    data = JSON.parse(readFileSync(exportPath, 'utf-8'));
  } catch (err) {
    throw new Error(`Failed to parse ChatGPT export: ${err.message}`);
  }

  // Handle both array format and object-with-array format
  const conversations = Array.isArray(data) ? data : (data.conversations || []);

  return conversations.map(parseConversation);
}

/**
 * Build a searchable document from a parsed conversation
 */
export function buildChatGPTDocument(entry) {
  const parts = [];

  if (entry.title) {
    parts.push(`Title: ${entry.title}`);
  }
  if (entry.firstPrompt) {
    parts.push(`First prompt: ${entry.firstPrompt}`);
  }
  if (entry.userMessages?.length > 0) {
    parts.push(`Key messages: ${entry.userMessages.join(' | ')}`);
  }

  return parts.join('\n');
}

export { DEFAULT_EXPORT_PATH };
