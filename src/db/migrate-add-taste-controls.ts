/**
 * 一次性 schema migration：app_settings 表加 taste 三旋钮列。
 *
 * 用于控制 AI 生成前端 UI 的风格偏好（taste-skill 三旋钮）：
 *   - designVariance: 偏离设计系统的程度 (0-100)
 *   - motionIntensity: 动效强度 (0-100)
 *   - visualDensity: 视觉密度/紧凑度 (0-100)
 *
 * 可重入：列已存在时跳过。
 *
 * 执行：tsx src/db/migrate-add-taste-controls.ts
 */
import { sql } from 'drizzle-orm'

import { db } from './client'

function safeAlter(stmt: string, columnName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ added column ${columnName}`)
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('duplicate column')) {
      console.log(`= column ${columnName} already exists, skip`)
    } else {
      throw err
    }
  }
}

safeAlter(`ALTER TABLE app_settings ADD COLUMN design_variance INTEGER DEFAULT 50`, 'design_variance')
safeAlter(`ALTER TABLE app_settings ADD COLUMN motion_intensity INTEGER DEFAULT 50`, 'motion_intensity')
safeAlter(`ALTER TABLE app_settings ADD COLUMN visual_density INTEGER DEFAULT 50`, 'visual_density')

console.log('done')
