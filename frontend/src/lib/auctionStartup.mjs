// Retry only the initial room subscription, never the admin start command.
export function watchAuctionStartup(socket, payload, getToken) {
  const delays = [2000, 4000, 8000, 16000]
  let timer, generation = 0, ready = false, stopped = false
  function cancel() {
    ++generation
    clearTimeout(timer)
  }
  function connect() {
    cancel()
    if (stopped) return
    const session = generation
    let attempt = 0
    async function join() {
      let token
      try {
        token = await getToken()
      } catch (error) {
        if (session === generation) console.warn('Auction token unavailable', error)
      }
      if (session !== generation || !socket.connected || (attempt > 0 && ready)) return
      if (token) socket.emit('room:join', { ...payload, token })
      if (!ready && session === generation && attempt < delays.length) {
        timer = setTimeout(join, delays[attempt++])
      }
    }
    join()
  }
  socket.on('connect', connect)
  socket.on('disconnect', cancel)
  if (socket.connected) connect()
  return {
    ready() {
      ready = true
      clearTimeout(timer)
      // Always let the initial join register viewer presence, even if a
      // broadcast arrived before the token. Suppress late retry emissions.
    },
    stop() {
      stopped = true
      cancel()
      socket.off('connect', connect)
      socket.off('disconnect', cancel)
    },
  }
}
