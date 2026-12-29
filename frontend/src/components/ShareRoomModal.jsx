import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  buildRoomInviteUrl,
  buildShareUrls,
  canUseNativeShare,
  copyTextSafely,
  getSportInviteDetails,
  sanitizeRoomCode,
  triggerNativeShare,
} from '../lib/roomShare'
import {
  CheckIcon,
  CloseIcon,
  CopySmallIcon,
  EmailIcon,
  FacebookLogo,
  InstagramLogo,
  LinkIcon,
  MessengerLogo,
  MoreShareIcon,
  SmsIcon,
  TelegramLogo,
  WhatsAppLogo,
  XLogo,
} from './ShareBrandIcons'

export default function ShareRoomModal({ open, onClose, roomCode, sport, roomName, onLog }) {
  const closeBtnRef = useRef(null)
  const toastTimerRef = useRef(null)
  const [toast, setToast] = useState(null) // { text, tone: 'success' | 'info' }
  const [copiedKey, setCopiedKey] = useState('') // 'code' | 'link' | ''

  const cleanCode = sanitizeRoomCode(roomCode)
  const inviteUrl = useMemo(() => buildRoomInviteUrl(cleanCode), [cleanCode])
  const shareData = useMemo(
    () => buildShareUrls({ roomCode: cleanCode, sport, roomName, inviteUrl }),
    [cleanCode, sport, roomName, inviteUrl]
  )
  const sportMeta = useMemo(() => getSportInviteDetails(sport), [sport])

  const showToast = (text, tone = 'success') => {
    clearTimeout(toastTimerRef.current)
    setToast({ text, tone })
    toastTimerRef.current = setTimeout(() => setToast(null), 2800)
  }

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    const focusTimer = setTimeout(() => closeBtnRef.current?.focus(), 40)

    return () => {
      clearTimeout(focusTimer)
      clearTimeout(toastTimerRef.current)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open || !cleanCode || typeof document === 'undefined') return null

  const openExternal = (url, label) => {
    const win = window.open(url, '_blank', 'noopener,noreferrer')
    if (!win) {
      copyTextSafely(shareData.message).then((ok) => {
        showToast(ok ? `Popup blocked — invitation copied for ${label}` : 'Please allow popups or copy the invite link', 'info')
      })
      return
    }
    onLog?.(`📤 Opened ${label} share`)
  }

  const openProtocol = (url, label) => {
    window.location.href = url
    onLog?.(`📤 Opened ${label} share`)
  }

  const handleCopyCode = async () => {
    const ok = await copyTextSafely(cleanCode)
    if (ok) {
      setCopiedKey('code')
      showToast(`Room code ${cleanCode} copied!`)
      onLog?.('📋 Room code copied')
      setTimeout(() => setCopiedKey((k) => (k === 'code' ? '' : k)), 2000)
    } else {
      showToast('Could not copy room code. Please copy manually.', 'info')
    }
  }

  const handleCopyLink = async () => {
    const ok = await copyTextSafely(inviteUrl)
    if (ok) {
      setCopiedKey('link')
      showToast('Invite link copied to clipboard!')
      onLog?.('🔗 Invite link copied')
      setTimeout(() => setCopiedKey((k) => (k === 'link' ? '' : k)), 2000)
    } else {
      showToast('Could not copy link. Select and copy manually.', 'info')
    }
  }

  const handleNativeOrCopyFallback = async (platformLabel) => {
    if (canUseNativeShare()) {
      const res = await triggerNativeShare({
        title: `Auction Arena — Room ${cleanCode}`,
        text: shareData.message,
        url: inviteUrl,
      })
      if (res.status === 'shared') {
        showToast('Invitation shared!')
        onLog?.(`📤 Shared via ${platformLabel}`)
        return
      }
      if (res.status === 'cancelled') {
        showToast('Share cancelled', 'info')
        return
      }
    }
    const ok = await copyTextSafely(shareData.message)
    showToast(
      ok
        ? `Invitation copied — paste it into ${platformLabel}`
        : `Direct ${platformLabel} share unavailable — copy the invite link below`,
      'info'
    )
    if (ok) onLog?.(`📋 Invitation copied for ${platformLabel}`)
  }

  const shareOptions = [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      icon: <WhatsAppLogo className="w-8 h-8" />,
      onClick: () => openExternal(shareData.whatsapp, 'WhatsApp'),
    },
    {
      id: 'telegram',
      label: 'Telegram',
      icon: <TelegramLogo className="w-8 h-8" />,
      onClick: () => openExternal(shareData.telegram, 'Telegram'),
    },
    {
      id: 'instagram',
      label: 'Instagram',
      icon: <InstagramLogo className="w-8 h-8" />,
      onClick: () => handleNativeOrCopyFallback('Instagram'),
    },
    {
      id: 'facebook',
      label: 'Facebook',
      icon: <FacebookLogo className="w-8 h-8" />,
      onClick: () => openExternal(shareData.facebook, 'Facebook'),
    },
    {
      id: 'messenger',
      label: 'Messenger',
      icon: <MessengerLogo className="w-8 h-8" />,
      onClick: () => handleNativeOrCopyFallback('Messenger'),
    },
    {
      id: 'x',
      label: 'X',
      icon: <XLogo className="w-8 h-8" />,
      onClick: () => openExternal(shareData.x, 'X'),
    },
    {
      id: 'sms',
      label: 'SMS',
      icon: (
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(34, 197, 94, 0.16)', color: '#4ade80', border: '0.5px solid rgba(34, 197, 94, 0.42)' }}
        >
          <SmsIcon className="w-4 h-4" />
        </span>
      ),
      onClick: () => openProtocol(shareData.sms, 'SMS'),
    },
    {
      id: 'email',
      label: 'Email',
      icon: (
        <span className="w-8 h-8 rounded-full flex items-center justify-center bg-amber-500/20 text-amber-300 border border-amber-400/35">
          <EmailIcon className="w-4 h-4" />
        </span>
      ),
      onClick: () => openProtocol(shareData.email, 'Email'),
    },
    {
      id: 'copy-link',
      label: copiedKey === 'link' ? 'Copied!' : 'Copy Link',
      icon: (
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center border transition-colors"
          style={
            copiedKey === 'link'
              ? { background: 'rgba(76,175,125,0.2)', color: '#6DCFA0', borderColor: 'rgba(76,175,125,0.45)' }
              : { background: 'rgba(242,166,35,0.16)', color: '#F2A623', borderColor: 'rgba(242,166,35,0.35)' }
          }
        >
          {copiedKey === 'link' ? <CheckIcon className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
        </span>
      ),
      onClick: handleCopyLink,
    },
    {
      id: 'more',
      label: 'More',
      icon: (
        <span className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-white border border-white/20">
          <MoreShareIcon className="w-4 h-4" />
        </span>
      ),
      onClick: () => handleNativeOrCopyFallback('your apps'),
    },
  ]

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 share-modal-backdrop"
      style={{ background: 'rgba(4, 6, 12, 0.78)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
      role="presentation"
    >
      <style>{`
        @keyframes aaShareFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes aaShareSheetUp { from { transform: translateY(28px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes aaSharePopIn { from { transform: scale(0.95) translateY(8px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
        .share-modal-backdrop { animation: aaShareFade 0.18s ease-out both; }
        .share-modal-panel { animation: aaShareSheetUp 0.24s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .share-modal-panel .aa-share-url-input {
          font-size: 0.78rem;
          line-height: 1.3;
          padding: 0.625rem 0.75rem;
          letter-spacing: -0.01em;
        }
        @media (max-width: 480px) {
          .share-modal-panel .aa-share-url-input {
            font-size: 0.65rem;
            padding: 0.6rem 0.55rem;
            letter-spacing: -0.02em;
          }
        }
        @media (max-width: 380px) {
          .share-modal-panel .aa-share-url-input {
            font-size: 0.56rem;
            padding: 0.55rem 0.45rem;
            letter-spacing: -0.03em;
          }
        }
        @media (max-width: 340px) {
          .share-modal-panel .aa-share-url-input {
            font-size: 0.5rem;
            padding: 0.55rem 0.38rem;
            letter-spacing: -0.035em;
          }
        }
        @media (min-width: 640px) {
          .share-modal-panel { animation: aaSharePopIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both; }
        }
        @media (prefers-reduced-motion: reduce) {
          .share-modal-backdrop, .share-modal-panel { animation: none; }
        }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-room-modal-title"
        className="share-modal-panel w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[90dvh]"
        style={{
          background: 'linear-gradient(180deg, #161420 0%, #0d0c14 100%)',
          border: '1px solid rgba(242, 166, 35, 0.28)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.8), 0 0 40px rgba(242, 166, 35, 0.08)',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 flex items-start justify-between gap-3 shrink-0" style={{ borderBottom: '0.5px solid rgba(255,255,255,0.08)' }}>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[2.5px] text-gold mb-1">
              {sportMeta.emoji} Invite Friends
            </div>
            <h2 id="share-room-modal-title" className="font-bebas text-3xl tracking-[2px] text-white leading-none">
              Share Room
            </h2>
            {roomName && (
              <p className="text-xs text-muted mt-1 truncate">{roomName}</p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-white hover:bg-white/10 transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-[#F2A623]"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="px-4 sm:px-6 pt-4 overflow-y-auto overscroll-contain space-y-5">
          {/* Room Code Pill */}
          <div
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl"
            style={{ background: 'rgba(242,166,35,0.08)', border: '0.5px solid rgba(242,166,35,0.3)' }}
          >
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[2px] text-muted">Room Code</div>
              <div className="font-bebas text-3xl tracking-[6px] text-gold leading-tight">{cleanCode}</div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-all active:scale-95 shrink-0 focus:outline-none focus:ring-2 focus:ring-[#F2A623]"
              style={
                copiedKey === 'code'
                  ? { background: 'rgba(76,175,125,0.2)', color: '#6DCFA0', border: '0.5px solid rgba(76,175,125,0.45)' }
                  : { background: 'rgba(242,166,35,0.16)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.4)' }
              }
            >
              {copiedKey === 'code' ? <CheckIcon className="w-3.5 h-3.5" /> : <CopySmallIcon className="w-3.5 h-3.5" />}
              {copiedKey === 'code' ? 'Copied' : 'Copy Code'}
            </button>
          </div>

          {/* Share Platforms Grid */}
          <div>
            <div className="text-[10px] uppercase tracking-[2px] text-muted mb-3">Share via</div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {shareOptions.map((opt) => {
                const isMore = opt.id === 'more'
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={opt.onClick}
                    className={`group flex items-center justify-center transition-all duration-150 hover:bg-white/[0.07] active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#F2A623] rounded-2xl ${
                      isMore
                        ? 'col-span-3 sm:col-span-1 flex-row sm:flex-col gap-2 sm:gap-1.5 py-2.5 sm:py-3 px-3 sm:px-1.5'
                        : 'flex-col gap-1.5 py-3 px-1.5'
                    }`}
                    style={{ background: 'rgba(255,255,255,0.03)', border: '0.5px solid rgba(255,255,255,0.08)' }}
                  >
                    <span className="transition-transform duration-150 group-hover:scale-110 group-active:scale-95 flex items-center justify-center">
                      {opt.icon}
                    </span>
                    <span className="text-[11px] font-medium text-slate-200 leading-tight text-center">
                      {isMore ? (
                        <>
                          <span className="sm:hidden">More sharing options</span>
                          <span className="hidden sm:inline">More</span>
                        </>
                      ) : (
                        opt.label
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Invite Link Field */}
          <div>
            <label htmlFor="aa-share-invite-url" className="text-[10px] uppercase tracking-[2px] text-muted block mb-1.5">
              Direct Invite Link
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="aa-share-invite-url"
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.target.select()}
                className="aa-input aa-share-url-input flex-1 min-w-0 font-mono"
                style={{ background: 'rgba(255,255,255,0.04)', color: '#e2e8f0' }}
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 sm:px-4 rounded-lg text-xs font-bold whitespace-nowrap transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#F2A623] shrink-0"
                style={
                  copiedKey === 'link'
                    ? { background: '#4CAF7D', color: '#07070e' }
                    : { background: '#F2A623', color: '#07070e' }
                }
              >
                {copiedKey === 'link' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Subtle status feedback */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-center"
              style={
                toast.tone === 'success'
                  ? { background: 'rgba(76,175,125,0.14)', color: '#6DCFA0', border: '0.5px solid rgba(76,175,125,0.35)' }
                  : { background: 'rgba(242,166,35,0.12)', color: '#F2A623', border: '0.5px solid rgba(242,166,35,0.3)' }
              }
            >
              {toast.text}
            </div>
          )}

          <p className="text-[11px] text-muted text-center leading-relaxed pb-1">
            Recipients open the link with <strong className="text-white/90">{cleanCode}</strong> prefilled. Instagram &amp; Messenger use your device share sheet or copy-to-paste fallback.
          </p>
        </div>
      </div>
    </div>,
    document.body
  )
}
