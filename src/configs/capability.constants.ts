/**
 * Actions that an LLM agent handles natively — no external tool registration needed.
 * These are "built-in" to every intelligent agent node.
 */
export const NATIVE_CAPABILITIES = new Set([
  'text_generation',
  'text_analysis',
  'text_generate',
  'text_analyze',
  'reasoning',
  'summarization',
  'translation',
  'generate',
  'analyze',
  'summarize',
  'reason',
  'search',
  'edit',
  'write',
  'modify',
  'ingest',
  'media_manager_ingest',
]);

/**
 * Generic targets that should NEVER trigger a CREDENTIALS prompt.
 * These are assumed to be public information sources or generic search targets.
 */
export const GENERIC_PUBLIC_TARGETS = new Set([
  'web',
  'site',
  'target',
  'unknown',
  'google.com',
  'search',
  'bing.com',
  'duckduckgo.com',
  'public',
  'media_manager_ingest',
  'sorcerytcg.com',
  'metagame',
  'metadata',
]);

/**
 * Maps specific sub-platforms/services to their parent identity providers for Vault lookups.
 */
export const PLATFORM_PARENT_MAP: Record<string, string> = {
  'google_drive': 'GOOGLE',
  'google_docs': 'GOOGLE',
  'google_sheets': 'GOOGLE',
  'gmail': 'GOOGLE',
  'instagram': 'META',
  'whatsapp': 'META',
  'facebook': 'META',
  'reddit.com': 'REDDIT',
  'old.reddit.com': 'REDDIT',
  'reddit_skim': 'REDDIT',
  'reddit_scrape': 'REDDIT',
};
