import { Suspense } from 'react'

import { PageFallback } from './PageFallback'

export function LazyPage({ children }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>
}
