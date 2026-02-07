#!/usr/bin/env node

/**
 * forager-gpt CLI
 * Semantic search across ChatGPT conversation exports
 */

import { program } from 'commander';
import { indexChatGPT } from '../src/indexer.js';
import { search } from '../src/search.js';
import { getStats, closeDb, DB_PATH } from '../src/db.js';
import { DEFAULT_EXPORT_PATH } from '../src/chatgpt-parser.js';

program
  .name('forager-gpt')
  .description('Semantic search across ChatGPT conversation exports')
  .version('1.0.0');

program
  .command('index')
  .description('Index ChatGPT conversations from export file')
  .option('-f, --file <path>', 'Path to conversations.json', DEFAULT_EXPORT_PATH)
  .option('--full', 'Re-index everything from scratch')
  .action(async (options) => {
    console.log(`📂 Indexing ChatGPT export: ${options.file}`);
    console.log('   (First run downloads ~22MB embedding model)\n');

    try {
      const result = await indexChatGPT({
        exportPath: options.file,
        full: options.full,
        onProgress: (event) => {
          if (event.type === 'indexed') {
            process.stdout.write(`\r   ${event.current}/${event.total} ${event.summary.slice(0, 50).padEnd(50)}`);
          } else if (event.type === 'error') {
            console.error(`\n   ⚠️  ${event.message}`);
          }
        },
      });

      console.log(`\n\n✅ Done!`);
      console.log(`   Indexed: ${result.indexed}`);
      console.log(`   Skipped: ${result.skipped} (unchanged)`);
      if (result.errors > 0) {
        console.log(`   Errors: ${result.errors}`);
      }
      console.log(`\n   Database: ${DB_PATH}`);
    } catch (err) {
      console.error(`\n❌ Error: ${err.message}`);
      process.exit(1);
    } finally {
      closeDb();
    }
  });

program
  .command('search <query>')
  .description('Search conversations by semantic similarity')
  .option('-n, --limit <number>', 'Number of results', '5')
  .action(async (query, options) => {
    try {
      const results = await search(query, parseInt(options.limit, 10));

      if (results.length === 0) {
        console.log('No matching conversations found.');
        return;
      }

      console.log();
      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        const date = r.modified ? new Date(r.modified).toLocaleDateString() : '';
        console.log(` ${i + 1}. [${r.score.toFixed(2)}] ${r.title}`);
        if (date) console.log(`    Date: ${date}`);
        if (r.firstPrompt) {
          const preview = r.firstPrompt.slice(0, 80).replace(/\n/g, ' ');
          console.log(`    "${preview}${r.firstPrompt.length > 80 ? '...' : ''}"`);
        }
        console.log(`    ID: ${r.sessionId}`);
        console.log();
      }
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    } finally {
      closeDb();
    }
  });

program
  .command('stats')
  .description('Show index statistics')
  .action(() => {
    try {
      const stats = getStats();
      console.log('\n📊 ChatGPT Forager Stats\n');
      console.log(`   Total conversations: ${stats.totalSessions}`);
      console.log(`   Oldest: ${stats.oldestSession || 'N/A'}`);
      console.log(`   Newest: ${stats.newestSession || 'N/A'}`);
      console.log(`\n   Database: ${DB_PATH}`);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    } finally {
      closeDb();
    }
  });

program.parse();
