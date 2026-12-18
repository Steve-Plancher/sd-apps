import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installHelp } from '../src/components/auth/tour/install'

const iphoneSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const ipadSafari = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1'
const macSafari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const iphoneChrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.7151.79 Mobile/15E148 Safari/604.1'
const iphoneMailView = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const androidChrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36'
const androidWebView = 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240605.024; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36'
const windowsChrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36'

test('Safari on iPhone and iPad gets Home Screen steps', () => {
  assert.equal(installHelp({ userAgent: iphoneSafari, standalone: false, touchPoints: 5 }), 'ios-safari')
  assert.equal(installHelp({ userAgent: ipadSafari, standalone: false, touchPoints: 5 }), 'ios-safari')
})

test('iPad desktop mode uses the same Safari user agent as a Mac', () => {
  assert.equal(installHelp({ userAgent: macSafari, standalone: false, touchPoints: 5 }), 'ios-safari')
  assert.equal(installHelp({ userAgent: macSafari, standalone: false, touchPoints: 0 }), 'desktop')
})

test('iPhone Chrome and a mail web view get the Safari handoff', () => {
  assert.equal(installHelp({ userAgent: iphoneChrome, standalone: false, touchPoints: 5 }), 'ios-other')
  assert.equal(installHelp({ userAgent: iphoneMailView, standalone: false, touchPoints: 5 }), 'ios-other')
})

test('Chrome on Android gets the Install app steps', () => {
  assert.equal(installHelp({ userAgent: androidChrome, standalone: false, touchPoints: 5 }), 'android-chrome')
  assert.equal(installHelp({ userAgent: androidWebView, standalone: false, touchPoints: 5 }), 'desktop')
})

test('Chrome on a touchscreen computer gets the computer steps', () => {
  assert.equal(installHelp({ userAgent: windowsChrome, standalone: false, touchPoints: 10 }), 'desktop')
})

test('standalone takes priority over the browser or device', () => {
  assert.equal(installHelp({ userAgent: iphoneMailView, standalone: true, touchPoints: 5 }), 'installed')
  assert.equal(installHelp({ userAgent: androidChrome, standalone: true, touchPoints: 5 }), 'installed')
  assert.equal(installHelp({ userAgent: windowsChrome, standalone: true, touchPoints: 0 }), 'installed')
})
