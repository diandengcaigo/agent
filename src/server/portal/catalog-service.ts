// ─── CatalogService ──────────────────────────────────────────
// Backstage-compatible plugin & template catalog service.

export type CatalogEntityKind = 'plugin' | 'template' | 'api' | 'component' | 'resource';

export interface CatalogEntity {
  apiVersion: string;
  kind: CatalogEntityKind;
  metadata: {
    name: string;
    namespace?: string;
    title?: string;
    description?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    tags?: string[];
    links?: Array<{ url: string; title?: string }>;
  };
  spec: Record<string, unknown>;
}

export interface PluginSpec {
  type: string;
  version: string;
  manifestUrl: string;
  lifecycle?: 'experimental' | 'production' | 'deprecated';
  owner?: string;
}

export interface TemplateSpec {
  type: string;
  source: string;
  parameters?: Record<string, unknown>;
  steps?: Array<{
    id: string;
    name: string;
    action: string;
    input?: Record<string, unknown>;
  }>;
}

export interface SearchResult {
  items: CatalogEntity[];
  totalItems: number;
  page?: number;
  pageSize?: number;
}

export class CatalogServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'ENTITY_NOT_FOUND' | 'ENTITY_ALREADY_EXISTS' | 'INVALID_INPUT',
  ) {
    super(message);
    this.name = 'CatalogServiceError';
  }
}

/** In-memory catalog store — swap for DB-backed implementation as needed. */
export class CatalogService {
  private entities: Map<string, CatalogEntity> = new Map();

  // ── Plugin registration ──────────────────────────────────

  registerPlugin(
    name: string,
    version: string,
    manifestUrl: string,
    options?: {
      title?: string;
      description?: string;
      owner?: string;
      tags?: string[];
      lifecycle?: 'experimental' | 'production' | 'deprecated';
      annotations?: Record<string, string>;
    },
  ): CatalogEntity {
    if (!name || !version || !manifestUrl) {
      throw new CatalogServiceError(
        'name, version, and manifestUrl are required',
        'INVALID_INPUT',
      );
    }

    const key = this.entityKey(name);
    if (this.entities.has(key)) {
      throw new CatalogServiceError(
        `Plugin "${name}" is already registered`,
        'ENTITY_ALREADY_EXISTS',
      );
    }

    const entity: CatalogEntity = {
      apiVersion: 'backstage.io/v1alpha1',
      kind: 'plugin',
      metadata: {
        name,
        title: options?.title ?? name,
        description: options?.description,
        tags: options?.tags,
        annotations: options?.annotations,
      },
      spec: {
        type: 'plugin',
        version,
        manifestUrl,
        owner: options?.owner,
        lifecycle: options?.lifecycle ?? 'experimental',
      } satisfies PluginSpec,
    };

    this.entities.set(key, entity);
    return entity;
  }

  // ── Template registration ────────────────────────────────

  registerTemplate(
    name: string,
    type: string,
    source: string,
    options?: {
      title?: string;
      description?: string;
      parameters?: Record<string, unknown>;
      steps?: Array<{
        id: string;
        name: string;
        action: string;
        input?: Record<string, unknown>;
      }>;
      tags?: string[];
    },
  ): CatalogEntity {
    if (!name || !type || !source) {
      throw new CatalogServiceError(
        'name, type, and source are required',
        'INVALID_INPUT',
      );
    }

    const key = this.entityKey(name);
    if (this.entities.has(key)) {
      throw new CatalogServiceError(
        `Template "${name}" is already registered`,
        'ENTITY_ALREADY_EXISTS',
      );
    }

    const entity: CatalogEntity = {
      apiVersion: 'backstage.io/v1alpha1',
      kind: 'template',
      metadata: {
        name,
        title: options?.title ?? name,
        description: options?.description,
        tags: options?.tags,
      },
      spec: {
        type,
        source,
        parameters: options?.parameters,
        steps: options?.steps,
      } satisfies TemplateSpec,
    };

    this.entities.set(key, entity);
    return entity;
  }

  // ── Search ───────────────────────────────────────────────

  search(
    query: string,
    options?: {
      kind?: CatalogEntityKind;
      page?: number;
      pageSize?: number;
    },
  ): SearchResult {
    const lowerQuery = query.toLowerCase();
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 20;

    let items = Array.from(this.entities.values());

    // Filter by kind
    if (options?.kind) {
      items = items.filter((e) => e.kind === options.kind);
    }

    // Text search on name, title, description, tags
    if (query) {
      items = items.filter(
        (e) =>
          e.metadata.name.toLowerCase().includes(lowerQuery) ||
          (e.metadata.title ?? '').toLowerCase().includes(lowerQuery) ||
          (e.metadata.description ?? '').toLowerCase().includes(lowerQuery) ||
          (e.metadata.tags ?? []).some((t) => t.toLowerCase().includes(lowerQuery)),
      );
    }

    const totalItems = items.length;
    const start = (page - 1) * pageSize;
    items = items.slice(start, start + pageSize);

    return { items, totalItems, page, pageSize };
  }

  // ── Plugin details ───────────────────────────────────────

  getPluginDetails(name: string): CatalogEntity {
    const key = this.entityKey(name);
    const entity = this.entities.get(key);
    if (!entity) {
      throw new CatalogServiceError(
        `Entity "${name}" not found in catalog`,
        'ENTITY_NOT_FOUND',
      );
    }
    return entity;
  }

  // ── Internal helpers ─────────────────────────────────────

  private entityKey(name: string): string {
    return name.toLowerCase().replace(/\s+/g, '-');
  }

  /** Remove an entity by name (useful for testing / cleanup). */
  remove(name: string): boolean {
    return this.entities.delete(this.entityKey(name));
  }

  /** Return all registered entities (useful for debugging). */
  listAll(): CatalogEntity[] {
    return Array.from(this.entities.values());
  }
}
