import { Check, Copy } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { SdsbMark } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { installHelp } from './install'

type Picture = 'share' | 'add' | 'home' | 'safari' | 'menu' | 'install' | 'address'

const drawings: Record<Picture, ReactNode> = {
  share: <path d="M26 29h-6a3 3 0 0 0-3 3v15a3 3 0 0 0 3 3h28a3 3 0 0 0 3-3V32a3 3 0 0 0-3-3h-6M34 38V10m-8 8 8-8 8 8" />,
  add: <>
    <rect x="4" y="15" width="60" height="30" rx="7" />
    <rect x="11" y="22" width="16" height="16" rx="3" />
    <path d="M15 30h8m-4-4v8m16-7h20m-20 6h13" />
  </>,
  home: <>
    <rect x="19" y="4" width="30" height="52" rx="6" />
    <rect x="26" y="13" width="16" height="16" rx="4" fill="var(--surface-1)" />
    <g transform="translate(25 12)"><SdsbMark size={18} /></g>
    <path d="M26 35h5m6 0h5m-16 7h5m6 0h5m-12 8h8" />
  </>,
  safari: <>
    <circle cx="34" cy="30" r="20" />
    <path d="m43 21-5 13-13 5 5-13Z" />
    <path d="M34 14v2m0 28v2M18 30h2m28 0h2" />
  </>,
  menu: <>
    <rect x="11" y="14" width="46" height="32" rx="6" />
    <path d="M18 24h18m-18 7h13" />
    <path d="M48 23h.1M48 30h.1M48 37h.1" strokeWidth="3" />
  </>,
  install: <>
    <rect x="4" y="15" width="60" height="30" rx="7" />
    <path d="M19 22v11m-4-4 4 4 4-4m-10 9h12m10-11h20m-20 6h13" />
  </>,
  address: <>
    <rect x="4" y="19" width="60" height="22" rx="6" />
    <path d="M12 30h26m13-6v10m-4-4 4 4 4-4" />
  </>,
}

function InstallPicture({ picture }: { picture: Picture }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 68 60" className="h-14 w-16 shrink-0 rounded-xl bg-surface-2 p-1 text-accent"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {drawings[picture]}
    </svg>
  )
}

function Instruction({ picture, children }: { picture: Picture; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <InstallPicture picture={picture} />
      <div className="min-w-0 text-[14px] leading-snug text-ink-secondary">{children}</div>
    </div>
  )
}

function SafariSteps() {
  return (
    <>
      <li><Instruction picture="share">In Safari, tap <strong className="text-ink">Share</strong>.</Instruction></li>
      <li><Instruction picture="add">Tap <strong className="text-ink">Add to Home Screen</strong>. Not there? You’re inside your mail app: tap the compass to open Safari first.</Instruction></li>
      <li>
        <Instruction picture="home">
          <strong className="text-ink">Open SDSB</strong> from your Home Screen. It keeps its own sign-in, so use your email and the password you just picked.
        </Instruction>
      </li>
    </>
  )
}

function CopyAddress({ address }: { address: string }) {
  const addressRef = useRef<HTMLElement>(null)
  const [status, setStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      setStatus('Address copied.')
    } catch {
      const text = addressRef.current
      const selection = window.getSelection()
      if (text && selection) {
        const range = document.createRange()
        range.selectNodeContents(text)
        selection.removeAllRanges()
        selection.addRange(range)
      }
      setStatus('Copy the address shown above.')
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
      <code ref={addressRef} className="min-w-0 text-[13px] break-all text-ink select-all">{address}</code>
      <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
        <Copy size={15} aria-hidden="true" /> Copy address
      </Button>
      <span role="status" className="basis-full text-[13px] text-ink-secondary">{status}</span>
    </div>
  )
}

export function InstallGuide() {
  const device = typeof window === 'undefined' ? null : window.navigator
  const help = installHelp({
    userAgent: device?.userAgent ?? '',
    standalone: device !== null && (window.matchMedia('(display-mode: standalone)').matches ||
      (device as Navigator & { standalone?: boolean }).standalone === true),
    touchPoints: device?.maxTouchPoints ?? 0,
  })
  const address = typeof window === 'undefined' ? '' : window.location.origin

  switch (help) {
    case 'installed':
      return (
        <p className="flex min-h-28 items-center justify-center gap-2 rounded-[20px] bg-surface-2 p-4 text-[17px] font-semibold text-ink split:min-h-44">
          <Check className="text-accent" size={22} aria-hidden="true" /> You’re all set
        </p>
      )
    case 'ios-safari':
    case 'ios-other':
      return (
        <ol className="grid gap-2.5 rounded-[20px] border border-border p-3" role="list">
          {help === 'ios-other' && (
            <li>
              <Instruction picture="safari"><strong className="text-ink">Open this page in Safari</strong> first. Copy the address and paste it there.</Instruction>
              <CopyAddress address={address} />
            </li>
          )}
          <SafariSteps />
        </ol>
      )
    case 'android-chrome':
      return (
        <ol className="grid gap-2.5 rounded-[20px] border border-border p-3" role="list">
          <li><Instruction picture="menu">In Chrome, tap the <strong className="text-ink">three-dot menu</strong>.</Instruction></li>
          <li><Instruction picture="install">Tap <strong className="text-ink">Install app</strong>.</Instruction></li>
        </ol>
      )
    case 'desktop':
      return (
        <ul className="grid gap-2.5 rounded-[20px] border border-border p-3" role="list">
          <li><Instruction picture="address">On a computer, look for <strong className="text-ink">Install</strong> in the address bar.</Instruction></li>
          <li>
            <Instruction picture="home">
              On your phone, type this address into your browser.
              <code className="mt-1 block text-[13px] break-all text-ink select-all">{address}</code>
            </Instruction>
          </li>
        </ul>
      )
  }
}
