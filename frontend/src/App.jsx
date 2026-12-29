import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useStore } from './store'
import AdSenseRouteGuard from './components/AdSenseRouteGuard'
import CookieConsentBanner from './components/CookieConsentBanner'
import { sanitizeRoomCode, savePendingJoinCode } from './lib/roomShare'

const LandingPage = lazy(() => import('./pages/LandingPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const AuthCallback = lazy(() => import('./pages/AuthCallback'))
const SetupPage = lazy(() => import('./pages/SetupPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CreateRoomPage = lazy(() => import('./pages/CreateRoomPage'))
const JoinRoomPage = lazy(() => import('./pages/JoinRoomPage'))
const LobbyPage = lazy(() => import('./pages/LobbyPage'))
const AuctionPage = lazy(() => import('./pages/AuctionPage'))
const UnsoldPage = lazy(() => import('./pages/UnsoldPage'))
const ReAuctionPage = lazy(() => import('./pages/ReAuctionPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const SquadsPage = lazy(() => import('./pages/SquadsPage'))
const ExportPage = lazy(() => import('./pages/ExportPage'))
const AnalysisPage = lazy(() => import('./pages/AnalysisPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const GalleryPage = lazy(() => import('./pages/GalleryPage'))
const GuidesPage = lazy(() => import('./pages/GuidesPage'))
const RulesPage = lazy(() => import('./pages/RulesPage'))
const HelpCenterPage = lazy(() => import('./pages/HelpCenterPage'))
const ChangelogPage = lazy(() => import('./pages/ChangelogPage'))
const GuestDemoPage = lazy(() => import('./pages/GuestDemoPage'))
const ChristmasPreviewPage = import.meta.env.DEV
  ? lazy(() => import('./pages/ChristmasPreviewPage'))
  : null

function PageLoader() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="text-center">
        <div className="text-5xl mb-3" style={{ animation:'spin 1s linear infinite' }}>⚡</div>
        <p className="text-muted font-mono text-xs tracking-widest">LOADING...</p>
      </div>
    </div>
  )
}

function Guard({ children, scrollable = false }) {
  const { pathname, search } = useLocation()
  const [ready, setReady] = useState(false)
  const { user, setUser, setProfile, loggingOut } = useStore()

  useEffect(() => {
    let mounted = true
    let activeSyncId = 0

    const syncAuth = async (incomingSession) => {
      const syncId = ++activeSyncId

      try {
        const { getProfileByUserId, getSessionWithProfile } = await import('./lib/supabase')
        let session = incomingSession
        let profile = null

        if (typeof session === 'undefined') {
          const restored = await getSessionWithProfile()
          session = restored.session
          profile = restored.profile
        } else if (session?.user) {
          profile = await getProfileByUserId(session.user.id)
        }

        if (!mounted || syncId !== activeSyncId) return

        setUser(session?.user ?? null)
        setProfile(profile)
      } finally {
        if (mounted && syncId === activeSyncId) setReady(true)
      }
    }

    syncAuth()

    let subscription

    import('./lib/supabase').then(({ supabase }) => {
      if (!mounted) return

      const authListener = supabase.auth.onAuthStateChange((_e, session) => {
        syncAuth(session)
      })

      subscription = authListener.data.subscription
    })

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [])

  // SIGNED_OUT can arrive before the initiating signOut promise resolves.
  if (!ready || (!user && loggingOut)) return <PageLoader />
  if (!user) {
    if (pathname === '/join') {
      const code = sanitizeRoomCode(new URLSearchParams(search).get('code'))
      if (code) {
        savePendingJoinCode(code)
        return <Navigate to={`/login?code=${encodeURIComponent(code)}`} replace />
      }
    }
    return <Navigate to="/login" replace />
  }
  // A fullscreen view can leave document scrolling unavailable. Give long
  // screens a fresh viewport on navigation. Game panels own their scroll.
  if (scrollable) return <div key={pathname} className="arena-scroll">{children}</div>
  return children
}

export default function App() {
  const setActiveUsers = useStore(s => s.setActiveUsers)
  const { pathname } = useLocation()

  useEffect(() => {
    if (pathname === '/') return

    let channel
    let cancelled = false

    import('./lib/supabase').then(({ supabase }) => {
      if (cancelled) return

      channel = supabase.channel('online-users', {
        config: {
          presence: {
            key: Math.random().toString(36).slice(2),
          },
        },
      })

      const updateActiveUsers = () => {
        const presenceState = channel.presenceState()
        const realCount = Object.keys(presenceState).length
        setActiveUsers(realCount)
      }

      channel
        .on('presence', { event: 'sync' }, updateActiveUsers)
        .on('presence', { event: 'join' }, updateActiveUsers)
        .on('presence', { event: 'leave' }, updateActiveUsers)

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() })
        }
      })
    })

    return () => {
      cancelled = true
      if (!channel) return
      import('./lib/supabase').then(({ supabase }) => supabase.removeChannel(channel))
    }
  }, [pathname, setActiveUsers])

  return (
    <AdSenseRouteGuard><Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/"                    element={<LandingPage />} />
        <Route path="/login"               element={<LoginPage />} />
        <Route path="/auth/callback"       element={<AuthCallback />} />
        <Route path="/privacy-policy"      element={<PrivacyPage />} />
        <Route path="/terms"               element={<TermsPage />} />
        <Route path="/about"               element={<AboutPage />} />
        <Route path="/how-it-works"        element={<HowItWorksPage />} />
        <Route path="/contact"             element={<ContactPage />} />
        <Route path="/gallery"             element={<GalleryPage />} />
        <Route path="/guides"              element={<GuidesPage />} />
        <Route path="/guides/:slug"        element={<GuidesPage />} />
        <Route path="/rules"               element={<RulesPage />} />
        <Route path="/help"                element={<HelpCenterPage />} />
        <Route path="/changelog"           element={<ChangelogPage />} />
        <Route path="/demo"                element={<GuestDemoPage />} />
        <Route path="/setup"               element={<Guard scrollable><SetupPage /></Guard>} />
        <Route path="/dashboard"           element={<Guard><DashboardPage /></Guard>} />
        <Route path="/create-room"         element={<Guard scrollable><CreateRoomPage /></Guard>} />
        <Route path="/join"                element={<Guard scrollable><JoinRoomPage /></Guard>} />
        <Route path="/lobby/:code"         element={<Guard scrollable><LobbyPage /></Guard>} />
        <Route path="/auction/:code"       element={<Guard><AuctionPage /></Guard>} />
        <Route path="/reauction/:code"     element={<Guard><ReAuctionPage /></Guard>} />
        <Route path="/unsold/:code"        element={<Guard scrollable><UnsoldPage /></Guard>} />
        <Route path="/admin"               element={<Guard scrollable><AdminPage /></Guard>} />
        <Route path="/squads/:code"        element={<Guard scrollable><SquadsPage /></Guard>} />
        <Route path="/export/:code"        element={<Guard scrollable><ExportPage /></Guard>} />
        <Route path="/analysis/:code"      element={<Guard scrollable><AnalysisPage /></Guard>} />
        {ChristmasPreviewPage && (
          <Route path="/christmas-preview" element={<ChristmasPreviewPage />} />
        )}
      </Routes>
      <CookieConsentBanner />
    </Suspense></AdSenseRouteGuard>
  )
}
