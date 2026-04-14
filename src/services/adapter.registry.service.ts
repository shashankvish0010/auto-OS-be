/**
 * ADAPTER REGISTRY SERVICE
 *
 * Implements the seedAdapter / learnedAdapter pattern from browserpla.md.
 *
 * A SeedAdapter is a probabilistic roadmap for a platform — pre-run, public-web-derived
 * hints that guide the LLM without hardcoding brittle flows. It is NEVER treated as
 * ground truth; runtime observations always override seed hints.
 *
 * Built-in adapters cover the most common platforms. Unknown platforms fall back to
 * the generic adapter, which the system treats as a blank slate.
 *
 * Design rules:
 *   - No hardcoded selectors in seedAdapters (they break on UI changes)
 *   - Confidence scores are hints, not guarantees
 *   - overlayKeywords are passed to BrowserRuntimeService.dismissOverlays() as extra signals
 *   - The system discovers the actual login URL autonomously; candidateAuthRoutes are
 *     optional starting guesses, not guaranteed paths
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PlatformType =
  | 'generic_saas'
  | 'creative_studio_app'
  | 'social_media_app'
  | 'upload_and_generate_app'
  | 'docs_productivity_app'
  | 'ecommerce_app'
  | 'unknown';

export interface SeedAdapterHints {
  auth: {
    /** Visible text signals indicating a logged-out state */
    loginSignals: string[];
    /** Visible text signals indicating a logged-in state */
    loggedInSignals: string[];
    supportsEmailPassword: boolean;
    supportsOAuth: boolean;
  };
  workspace: {
    /** Keywords that confirm the user is in the product workspace */
    readySignals: string[];
    /** Navigation labels that lead to the workspace */
    navigationClues: string[];
  };
  generation: {
    /** Keywords on trigger buttons */
    triggerKeywords: string[];
    /** Visible text/CSS while the platform is working */
    generatingSignals: string[];
    /** Visible text/CSS when output is ready */
    completionSignals: string[];
  };
  recovery: {
    /** Extra close-button label texts for this platform's specific overlays */
    overlayKeywords: string[];
    /** URL fragments or page titles that indicate a dead end */
    likelyDeadEnds: string[];
    antiBotRisk: 'low' | 'medium' | 'high' | 'unknown';
  };
}

export interface SeedAdapter {
  platformKey: string;
  platformDisplayName: string;
  platformType: PlatformType;
  entryPoints: {
    homepage: string;
    /** Best-guess auth entry points — agent will verify these at runtime */
    candidateAuthRoutes: string[];
    /** Where the product workspace likely lives after login */
    candidateWorkspaceRoutes: string[];
  };
  hints: SeedAdapterHints;
  constraints: {
    requiresAuthentication: boolean;
    supportsFileUpload: boolean;
    supportsLongRunningJobs: boolean;
  };
  /** Seed confidence (0–1). Low = agent should rely more on runtime discovery. */
  confidence: {
    overall: number;
    auth: number;
    workspace: number;
    generation: number;
  };
}


// ---------------------------------------------------------------------------
// Dynamic Adapter Loader (DB/AI-backed)
// ---------------------------------------------------------------------------

// Example: Replace with your DB/model integration
async function loadAdapterFromDB(platformKey: string): Promise<SeedAdapter | null> {
  // TODO: Implement DB lookup for adapter by platformKey
  return null;
}

async function saveAdapterToDB(adapter: SeedAdapter): Promise<void> {
  // TODO: Implement DB save for new/learned adapter
}

async function generateAdapterWithAI(platformKey: string, homepageUrl?: string): Promise<SeedAdapter> {
  // TODO: Implement AI-based adapter generation (pattern analysis, LLM, etc.)
  // For now, return a generic adapter with the homepageUrl
  return {
    platformKey,
    platformDisplayName: platformKey.charAt(0).toUpperCase() + platformKey.slice(1),
    platformType: 'unknown',
    entryPoints: {
      homepage: homepageUrl || '',
      candidateAuthRoutes: homepageUrl ? [homepageUrl] : [],
      candidateWorkspaceRoutes: [],
    },
    hints: {
      auth: {
        loginSignals: ['sign in', 'log in', 'login', 'email', 'username', 'password'],
        loggedInSignals: ['dashboard', 'home', 'profile', 'account', 'logout', 'sign out'],
        supportsEmailPassword: true,
        supportsOAuth: false,
      },
      workspace: {
        readySignals: ['dashboard', 'workspace', 'home'],
        navigationClues: ['home', 'dashboard', 'settings'],
      },
      generation: {
        triggerKeywords: ['generate', 'create', 'submit', 'run'],
        generatingSignals: ['loading', 'processing', 'please wait'],
        completionSignals: ['done', 'complete', 'download', 'result'],
      },
      recovery: {
        overlayKeywords: ['close', 'dismiss', 'no thanks', 'skip', 'accept', 'got it', 'ok', 'okay'],
        likelyDeadEnds: ['404', 'not found', 'error'],
        antiBotRisk: 'unknown',
      },
    },
    constraints: {
      requiresAuthentication: false,
      supportsFileUpload: false,
      supportsLongRunningJobs: false,
    },
    confidence: { overall: 0.3, auth: 0.3, workspace: 0.3, generation: 0.3 },
  };
}

export class AdapterRegistryService {
  /**
   * Returns the best seedAdapter for a given service/platform name.
   * Loads from DB if available, otherwise generates with AI and saves.
   * Always normalizes the key (lowercase, strips spaces and dots).
   *
   * @param serviceName  The serviceName stored in VaultCredential (e.g. "HIGGSFIELD.AI")
   * @param homepageUrl  If provided, injected into the adapter's homepage field
   */
  public static async resolve(serviceName: string, homepageUrl?: string): Promise<SeedAdapter> {
    const key = serviceName
      .toLowerCase()
      .replace(/\.ai$/, '')   // strip .ai TLD suffix (higgsfield.ai → higgsfield)
      .replace(/[.\s-]/g, '') // strip dots, spaces, dashes
      .trim();

    // Try to load from DB
    let adapter = await loadAdapterFromDB(key);
    if (adapter) {
      // Optionally inject homepageUrl
      if (homepageUrl) {
        adapter.entryPoints.homepage = homepageUrl;
        if (!adapter.entryPoints.candidateAuthRoutes.length) {
          adapter.entryPoints.candidateAuthRoutes = [homepageUrl];
        }
      }
      return adapter;
    }

    // Not found: generate with AI
    adapter = await generateAdapterWithAI(key, homepageUrl);
    await saveAdapterToDB(adapter);
    return adapter;
  }

  /** Returns all known platform keys (stub: DB-backed) */
  public static async listPlatforms(): Promise<string[]> {
    // TODO: Implement DB-backed platform key listing
    return [];
  }
}
