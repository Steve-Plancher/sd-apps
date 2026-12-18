import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
// Read incoming welcome links before imports that initialize auth.
import { applyWorkspace, useAppAddress, type Workspace } from '@/lib/workspace'
import { BrainWorkspace } from '@/brain-workspace'
import { SignIn } from '@/components/auth/sign-in'
import { Welcome } from '@/components/auth/welcome'
import { SdbtMark, SdsbMark } from '@/components/brand/logo'
import { useAuth } from '@/hooks/use-auth'
import { useTheme } from '@/hooks/use-theme'
import { href } from '@/lib/router'
import { loadBody, loadedBody, setBodyAccount } from '@/lib/switch-workspace'

const LazyBody = lazy(loadBody)

export default function App() {
  const session = useAuth()
  const address = useAppAddress()
  const workspace = address?.workspace === 'body' ? 'body' : 'brain'
  // Signing in is SDSB's page, whichever address you arrived on.
  const look: Workspace = session === null ? 'brain' : workspace
  const focusToday = useRef(false)

  useLayoutEffect(() => applyWorkspace(look), [look])
  const theme = useTheme(look)
  useLayoutEffect(() => {
    if (!focusToday.current || address?.workspace !== 'brain' || session === undefined) return
    focusToday.current = false
    if (!session) return
    const heading = document.querySelector<HTMLHeadingElement>('main h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
  }, [address, session])

  if (!address || session === undefined) return <Loading workspace={workspace} />
  if (address.workspace === 'welcome') {
    return <Welcome key={address.visit} link={address.link} session={session} onDone={() => {
      focusToday.current = true
      window.location.replace(href.today)
    }} />
  }
  return session ? (
    <SignedIn key={session.user.id} userId={session.user.id} email={session.user.email ?? ''} workspace={workspace} theme={theme} />
  ) : (
    <SignIn />
  )
}

function Loading({ workspace }: { workspace: Workspace }) {
  const Mark = workspace === 'body' ? SdbtMark : SdsbMark
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true">
      <Mark size={48} className="motion-safe:animate-pulse" />
    </div>
  )
}

function SignedIn({ userId, email, workspace, theme: { mode, setMode } }: {
  userId: string; email: string; workspace: Workspace; theme: ReturnType<typeof useTheme>
}) {
  // Brain's data isn't requested until Brain has been opened.
  const [brainOpened, setBrainOpened] = useState(workspace === 'brain')
  if (workspace === 'brain' && !brainOpened) setBrainOpened(true)

  useLayoutEffect(() => setBodyAccount(userId), [userId])

  // Fetch the Body chunk quietly, so the first flip doesn't wait for it.
  useEffect(() => {
    const t = setTimeout(() => void loadBody().catch(() => {}), 1500)
    return () => clearTimeout(t)
  }, [])

  return (
    <>
      {brainOpened && (
        <BrainWorkspace active={workspace === 'brain'} email={email} mode={mode} onMode={setMode} />
      )}
      {workspace === 'body' && (
        <Suspense fallback={<Loading workspace="body" />}>
          <Body userId={userId} email={email} mode={mode} onMode={setMode} />
        </Suspense>
      )}
    </>
  )
}

/** Chosen once per visit, so a late load can't swap the component and reset the screen. */
function Body(props: ComponentProps<typeof LazyBody>) {
  const [Workspace] = useState(() => loadedBody() ?? LazyBody)
  return <Workspace {...props} />
}
