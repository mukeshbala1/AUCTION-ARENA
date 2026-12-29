// Official local SVG brand logos (zero external network requests) & standard UI share icons

export function ShareActionIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" />
    </svg>
  )
}

export function WhatsAppLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#25D366" />
      <path
        fill="#FFFFFF"
        d="M34.6 13.4A14.8 14.8 0 0 0 11.4 31.3L9.5 38.5l7.4-1.9a14.8 14.8 0 0 0 7.1 1.8h.1a14.8 14.8 0 0 0 10.5-25Zm-10.5 22.5h-.1a12.3 12.3 0 0 1-6.3-1.7l-.5-.3-4.4 1.2 1.2-4.3-.3-.5a12.3 12.3 0 1 1 10.4 5.6Zm6.8-9.2c-.4-.2-2.2-1.1-2.5-1.2-.3-.1-.6-.2-.8.2-.2.4-1 1.2-1.2 1.5-.2.2-.4.3-.8.1a10 10 0 0 1-3-1.9 11.4 11.4 0 0 1-2.1-2.6c-.2-.4 0-.6.2-.8l.5-.6c.2-.2.2-.4.4-.6.1-.2 0-.5 0-.7l-1.1-2.7c-.3-.7-.6-.6-.8-.6h-.7c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.4 3.6 1.5 3.8c.2.2 2.7 4.1 6.5 5.8.9.4 1.6.6 2.2.8.9.3 1.8.2 2.4.1.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.4-.3-.8-.5Z"
      />
    </svg>
  )
}

export function TelegramLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#26A5E4" />
      <path
        fill="#FFFFFF"
        d="M11.2 23.6c8.2-3.6 13.7-5.9 16.4-7 7.8-3.2 9.4-3.8 10.5-3.8.2 0 .8.1 1.1.3.3.2.4.6.4.8 0 .2.1.8 0 1.2-.4 4.5-2.3 15.3-3.2 20.3-.4 2.1-1.2 2.8-1.9 2.9-1.6.1-2.9-1.1-4.5-2.1-2.5-1.6-3.9-2.6-6.3-4.2-2.8-1.8-1-2.8.6-4.5.4-.4 7.6-6.9 7.7-7.5 0-.1 0-.4-.2-.5-.2-.2-.5-.1-.7 0-.3.1-4.9 3.1-13.9 9.2-1.3.9-2.5 1.3-3.6 1.3-1.2 0-3.5-.7-5.2-1.2-2.1-.7-3.7-1-3.6-2.2.1-.6.9-1.2 2.4-1.8Z"
      />
    </svg>
  )
}

export function InstagramLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient id="aa-ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="5%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#aa-ig-grad)" />
      <rect x="11" y="11" width="26" height="26" rx="7.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" />
      <circle cx="24" cy="24" r="6.3" fill="none" stroke="#FFFFFF" strokeWidth="3.2" />
      <circle cx="32.4" cy="15.6" r="2.1" fill="#FFFFFF" />
    </svg>
  )
}

export function FacebookLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M32.8 30.8 33.9 24h-6.6v-4.4c0-1.9.9-3.7 3.9-3.7h3v-5.8s-2.7-.5-5.3-.5c-5.4 0-9 3.3-9 9.2V24h-6v6.8h6v16.4a24 24 0 0 0 7.4 0V30.8h5.5Z"
      />
    </svg>
  )
}

export function MessengerLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient id="aa-msg-grad" cx="19%" cy="99%" r="109%">
          <stop offset="0%" stopColor="#0099FF" />
          <stop offset="61%" stopColor="#A033FF" />
          <stop offset="93%" stopColor="#FF5280" />
          <stop offset="100%" stopColor="#FF7061" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="24" fill="url(#aa-msg-grad)" />
      <path
        fill="#FFFFFF"
        d="M24 10.5c-7.9 0-14 5.7-14 13.4 0 4 1.7 7.5 4.4 9.9.2.2.4.5.4.8l.1 2.5c0 .8.8 1.3 1.5 1l2.8-1.2c.2-.1.5-.1.8 0 1.3.3 2.6.5 4 .5 7.9 0 14-5.7 14-13.4S31.9 10.5 24 10.5Zm8.4 10.3-4.1 6.5c-.7 1-2 1.3-3 .5l-3.3-2.5a1.2 1.2 0 0 0-1.4 0l-4.4 3.4c-.6.4-1.4-.3-1-1l4.1-6.5c.7-1 2-1.3 3-.5l3.3 2.5c.4.3 1 .3 1.4 0l4.4-3.4c.6-.4 1.4.3 1 1Z"
      />
    </svg>
  )
}

export function XLogo({ className = 'w-7 h-7' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#0B0B0F" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      <path
        fill="#FFFFFF"
        d="M26.9 21.8 35.6 12h-2.1l-7.5 8.5L20 12h-7l9.1 13-9.1 10.3h2.1l8-9 6.3 9h7l-9.5-13.5Zm-2.8 3.2-.9-1.3-7.3-10.2h3.2l5.9 8.2.9 1.3 7.7 10.7h-3.2l-6.3-8.7Z"
      />
    </svg>
  )
}

export function SmsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <path d="M8 10h.01M12 10h.01M16 10h.01" strokeWidth="2.5" />
    </svg>
  )
}

export function EmailIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  )
}

export function LinkIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}

export function CheckIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

export function MoreShareIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </svg>
  )
}

export function CopySmallIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

export function CloseIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
