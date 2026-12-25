import { useCallback, useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/tauri'
import type { NetworkSample, SystemStats } from '../lib/types'

/** Poll interval in ms. 80 samples at 500 ms is the "last 40 s" shown on the charts. */
export const POLL_INTERVAL_MS = 500
export const HISTORY_LENGTH = 80

/** Exponential smoothing factor for the network chart, so bursts read as waves instead of spikes. */
const NETWORK_SMOOTHING = 0.35

function push<T>(history: T[], sample: T): T[] {
  const next = [...history, sample]
  return next.length > HISTORY_LENGTH ? next.slice(-HISTORY_LENGTH) : next
}

/**
 * Polls the Rust side for a fresh `SystemStats` every `POLL_INTERVAL_MS`
 * and keeps a short history for the CPU and network sparklines.
 */
export function useSystemStats() {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isFetching, setIsFetching] = useState(false)
  const [cpuHistory, setCpuHistory] = useState<number[]>([])
  const [networkHistory, setNetworkHistory] = useState<NetworkSample[]>([])
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setIsFetching(true)
    try {
      const sample = await invoke<SystemStats>('get_system_stats')
      setStats(sample)
      setError(null)
      setCpuHistory(prev => push(prev, Math.round(sample.cpu_percent)))
      setNetworkHistory(prev => {
        const last = prev[prev.length - 1]
        const smooth = (current: number, previous: number | undefined) =>
          previous === undefined ? current : previous + (current - previous) * NETWORK_SMOOTHING
        return push(prev, {
          down: smooth(sample.net_down_kbps, last?.down),
          up: smooth(sample.net_up_kbps, last?.up),
        })
      })
    } catch (err) {
      console.error(err)
      setError('Unable to read system metrics.')
    } finally {
      inFlight.current = false
      setIsFetching(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [refresh])

  return { stats, error, isFetching, cpuHistory, networkHistory, refresh }
}
