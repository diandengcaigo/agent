// ─── Portal: Developer Portal Services ──────────────────────
// Barrel exports for catalog and certification services.

export { CatalogService, CatalogServiceError } from './catalog-service';
export type {
  CatalogEntity,
  CatalogEntityKind,
  PluginSpec,
  TemplateSpec,
  SearchResult,
} from './catalog-service';

export { CertificationService, CertificationServiceError } from './certification-service';
export type {
  CertStatus,
  CertRecord,
  CertCheckResult,
  CertSummary,
} from './certification-service';
