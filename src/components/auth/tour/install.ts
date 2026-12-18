type InstallDevice = {
  userAgent: string
  standalone: boolean
  touchPoints: number
}

export type InstallHelp = 'installed' | 'ios-safari' | 'ios-other' | 'android-chrome' | 'desktop'

export function installHelp({ userAgent, standalone, touchPoints }: InstallDevice): InstallHelp {
  if (standalone) return 'installed'

  // iPadOS uses a Mac user agent when it requests the desktop version of a site.
  const ios = /\b(iPhone|iPad|iPod)\b/i.test(userAgent) ||
    (/\bMacintosh\b/i.test(userAgent) && touchPoints > 1)
  if (ios) {
    const safari = /\bVersion\/[\d.]+\b.*\bSafari\//i.test(userAgent)
    const otherApp = /\b(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA|Gmail|Outlook|MobileMail|FBAN|FBAV|Instagram|Brave|Vivaldi)\b/i.test(userAgent)
    return safari && !otherApp ? 'ios-safari' : 'ios-other'
  }

  const androidChrome = /\bAndroid\b/i.test(userAgent) && /\bChrome\//i.test(userAgent)
  const otherAndroidApp = /; wv\)|\b(Version|SamsungBrowser|EdgA|OPR|UCBrowser|YaBrowser|DuckDuckGo|Vivaldi)\//i.test(userAgent)
  return androidChrome && !otherAndroidApp ? 'android-chrome' : 'desktop'
}
