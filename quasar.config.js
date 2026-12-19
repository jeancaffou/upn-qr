// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from '#q-app'
import { buildId, configurePrecache, updateFile } from './src-pwa/build-update.js'

export default defineConfig(ctx => ({
  htmlVariables: { pwaBuildId: buildId },

  boot: [],

  css: [
    'app.scss'
  ],

  extras: [
    'roboto-font', // includes Latin Extended (č, š, ž, ...)
    'material-icons'
  ],

  build: {
    // The app's components use the Options API
    vueOptionsAPI: true,
    publicPath: 'upn-qr',
    target: {
      browser: 'baseline-widely-available',
      node: 'node22'
    },
    vueRouterMode: 'hash',
    extendViteConf (viteConf) {
      if (ctx.prod && ctx.mode.pwa) viteConf.build.manifest = updateFile
    },
    defineEnv: {
      PWA_BUILD_ID: buildId
    }
  },

  devServer: {
    port: 9134,
    open: true
  },

  framework: {
    config: {},
    plugins: []
  },

  animations: [],

  pwa: {
    workboxMode: 'InjectManifest',
    extendPWAInjectManifestOptions (options) {
      configurePrecache(options, ctx.prod)
    }
  }
}))
