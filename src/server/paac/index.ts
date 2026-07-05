/**
 * PAAC — barrel export for the four P0 business logic services.
 *
 * Import all four services from a single path:
 *   import { detectRequirementGaps, createAssumption, ... } from '@/server/paac'
 */
export * from '../requirement-gap-service'
export * from '../assumption-manager-service'
export * from '../quality-gate-service'
export * from '../context-trust-boundary'
