/**
 * PAAC — barrel export for all PAAC subdirectory services.
 *
 * Import PAAC services from a single path:
 *   import { detectRequirementGaps, createAssumption, ... } from '@/server/paac'
 *
 * Each subdirectory re-exports from the actual src/server/ files.
 * No files are moved — only re-export wrappers.
 */

// Re-export from subdirectory indexes
export * from './kernel'
export * from './projects'
export * from './requirements'
export * from './assumptions'
export * from './tasks'
export * from './runs'
export * from './tools'
export * from './approvals'
export * from './artifacts'
export * from './events'
export * from './audit'
export * from './context'

// Maintain backward compatibility with direct imports
export * from '../requirement-gap-service'
export * from '../assumption-manager-service'
export * from '../quality-gate-service'
export * from '../context-trust-boundary'
