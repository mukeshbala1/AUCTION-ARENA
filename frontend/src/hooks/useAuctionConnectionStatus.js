import { useEffect, useRef, useState } from 'react'
import { getSocket } from '../lib/socket'
import { computeAuctionBannerState } from '../lib/auctionStatus'

export default function useAuctionConnectionStatus({
  phase,
  hasPlayer,
  hasAuthoritativeState,
  paused,
  isTransitioning,
  isReconciling,
  lastSignalAtRef,
  mode = 'auction',
}) {
  const socketRef = useRef(null)
  const [socketConnected, setSocketConnected] = useState(() => {
    try {
      return Boolean(getSocket()?.connected)
    } catch {
      return false
    }
  })
  const disconnectAtRef = useRef(socketConnected ? null : Date.now())
  const reconcileStartAtRef = useRef(null)
  const transitionStartAtRef = useRef(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const socket = getSocket()
    socketRef.current = socket
    setSocketConnected(Boolean(socket.connected))
    if (!socket.connected && disconnectAtRef.current === null) {
      disconnectAtRef.current = Date.now()
    }

    const handleConnect = () => {
      disconnectAtRef.current = null
      setSocketConnected(true)
      setNow(Date.now())
    }
    const handleDisconnect = () => {
      if (disconnectAtRef.current === null) {
        disconnectAtRef.current = Date.now()
      }
      setSocketConnected(false)
      setNow(Date.now())
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [])

  useEffect(() => {
    if (isReconciling) {
      if (reconcileStartAtRef.current === null) reconcileStartAtRef.current = Date.now()
    } else {
      reconcileStartAtRef.current = null
    }
  }, [isReconciling])

  useEffect(() => {
    if (isTransitioning) {
      if (transitionStartAtRef.current === null) transitionStartAtRef.current = Date.now()
    } else {
      transitionStartAtRef.current = null
    }
  }, [isTransitioning])

  // Lightweight local clock tick only (zero network/DB/socket polling)
  useEffect(() => {
    const intervalId = setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => clearInterval(intervalId)
  }, [])

  const disconnectAgeMs = disconnectAtRef.current ? Math.max(0, now - disconnectAtRef.current) : 0
  const reconcileAgeMs = reconcileStartAtRef.current ? Math.max(0, now - reconcileStartAtRef.current) : 0
  const transitionAgeMs = transitionStartAtRef.current ? Math.max(0, now - transitionStartAtRef.current) : 0
  const lastSignalAt = lastSignalAtRef?.current || now
  const timeSinceLastSignalMs = Math.max(0, now - lastSignalAt)

  const bannerState = computeAuctionBannerState({
    phase,
    hasPlayer,
    hasAuthoritativeState,
    paused,
    isTransitioning,
    transitionAgeMs,
    socketConnected,
    disconnectAgeMs,
    isReconciling,
    reconcileAgeMs,
    timeSinceLastSignalMs,
    mode,
  })

  return {
    socketConnected,
    bannerState,
  }
}
