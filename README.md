# forager-chatgpt

Semantic search across your ChatGPT conversation history. Find any past conversation.

Inspired by [session-forager](https://github.com/fabianharmikstelzer/forager) for Claude Code.

## Install

```bash
npm install -g forager-chatgpt
```

## Quick Start

### 1. Export your ChatGPT data

1. Go to [ChatGPT Settings](https://chat.openai.com/) → Data Controls → Export Data
2. Wait for email with download link
3. Extract the zip and copy `conversations.json` to `~/.chatgpt/conversations.json`

```bash
mkdir -p ~/.chatgpt
cp ~/Downloads/chatgpt-export/conversations.json ~/.chatgpt/
```

### 2. Index your conversations

```bash
forager-gpt index  # First run downloads ~22MB embedding model
```

### 3. Search!

```bash
forager-gpt search "that python script for parsing CSVs"

 1. [0.87] CSV Data Processing Script (Jan 22)
    "How do I read a large CSV file efficiently in Python..."
    ID: chatgpt-abc123

 2. [0.71] Pandas DataFrame Help (Dec 15)
    "I need to filter rows where..."
    ID: chatgpt-def456
```

## Commands

| Command | Description |
|---------|-------------|
| `forager-gpt index` | Index all conversations (incremental) |
| `forager-gpt index --full` | Re-index everything from scratch |
| `forager-gpt index -f <path>` | Index from custom export path |
| `forager-gpt search "query"` | Semantic search |
| `forager-gpt search "query" -n 10` | Return more results |
| `forager-gpt stats` | Show index statistics |

## How It Works

- **100% local**: Embeddings run locally via [@huggingface/transformers](https://huggingface.co/docs/transformers.js) — no API keys, no network calls after first model download
- **Model**: [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) (384-dim vectors, ~22MB)
- **Storage**: SQLite database at `~/.chatgpt/session-memory.db`
- **Search**: Cosine similarity against all stored embeddings

## What Gets Indexed

For each conversation:
- Title
- First user prompt
- Up to 8 key user messages (truncated to 300 chars each)

## ChatGPT Export Format

The export contains a `conversations.json` with structure:

```json
[
  {
    "id": "abc123",
    "title": "My Conversation",
    "create_time": 1704067200,
    "update_time": 1704153600,
    "mapping": {
      "node-id": {
        "message": {
          "author": {"role": "user"},
          "content": {"parts": ["Hello..."]}
        }
      }
    }
  }
]
```

## Combining with Claude Code Forager

If you use both ChatGPT and Claude Code, you can search both:

```bash
# Search ChatGPT
forager-gpt search "auth bug"

# Search Claude Code
forager search "auth bug"
```

Or build a unified search that queries both databases!

## Requirements

- Node.js 18+
- ChatGPT data export

## License

MIT
