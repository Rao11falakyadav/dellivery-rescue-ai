import { useEffect, useRef } from 'react'

export function useAutoRefresh(callback: () => void, enabled: boolean, intervalMs = 10000) {
  const saved = useRef(callback)
  saved.current = callback

  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => {
      saved.current()
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [enabled, intervalMs])
}
