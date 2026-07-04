import { toast } from 'sonner'

/**
 * 统一通知工具 —— 应用内所有 toast 通知经过此模块。
 * 使用 sonner 的 richColors 模式（已在 layout.tsx 配置）。
 */

/** 成功通知 */
export function notifySuccess(message: string, description?: string) {
  toast.success(message, { description })
}

/** 错误通知 */
export function notifyError(message: string, description?: string) {
  toast.error(message, { description, duration: 6000 })
}

/** 中立信息通知 */
export function notifyInfo(message: string, description?: string) {
  toast.info(message, { description })
}

/** 警告通知 */
export function notifyWarning(message: string, description?: string) {
  toast.warning(message, { description, duration: 5000 })
}
