import type { CapacitorConfig } from '@capacitor/cli'

// Android/iOS app (synopsis 5.1): wraps the same web build (dist/), so it works offline like the PWA.
const config: CapacitorConfig = {
  appId: 'com.swasthfit.app',
  appName: 'SwasthFit',
  webDir: 'dist',
}

export default config
