declare module '@gsap/react' {
  import { type DependencyList, type MutableRefObject } from 'react'

  interface UseGSAPOptions {
    scope?: MutableRefObject<HTMLElement | null>
    dependencies?: DependencyList
    revertOnUpdate?: boolean
  }

  export function useGSAP(
    callback: () => void | (() => void),
    options?: UseGSAPOptions | DependencyList,
  ): void
}
