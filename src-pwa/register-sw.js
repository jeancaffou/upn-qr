import { isStartPage, updateParam } from './update-settings.js'

const workers = navigator.serviceWorker

if (workers) {
  if (import.meta.env.QUASAR_PROD) {
    const runningBuild = import.meta.env.PWA_BUILD_ID
    const url = new URL(window.location.href)
    if (url.searchParams.get(updateParam) === runningBuild) {
      url.searchParams.delete(updateParam)
      history.replaceState(history.state, '', url)
    }
  }

  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

function register () {
  workers.register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, { updateViaCache: 'none' }).then(registration => {
    if (!import.meta.env.QUASAR_PROD) return
    const runningBuild = import.meta.env.PWA_BUILD_ID
    const interval = 5 * 60 * 1000
    let lastCheck = -Infinity
    let reloading = false

    // Everything the user entered is kept in the URL and localStorage, so a reload only has to
    // wait until they are not typing or picking a date.
    function readyToReload () {
      return !reloading && navigator.onLine && document.visibilityState === 'visible' &&
        isStartPage(new URL(window.location.href)) &&
        !document.querySelector('.q-dialog, .q-menu, input:focus, textarea:focus, [contenteditable]:focus')
    }

    function check () {
      if (document.visibilityState !== 'visible' || !navigator.onLine || reloading) return
      if (Date.now() - lastCheck >= interval) {
        lastCheck = Date.now()
        void registration.update().catch(() => {})
      }
      if (readyToReload()) workers.controller?.postMessage('pwa-build')
    }

    workers.addEventListener('message', event => {
      if (event.source !== workers.controller || event.data?.type !== 'pwa-build' ||
          !(Number(event.data.build) > Number(runningBuild)) || !readyToReload()) return
      const url = new URL(window.location.href)
      if (url.searchParams.get(updateParam) === event.data.build) return
      url.searchParams.set(updateParam, event.data.build)
      reloading = true
      window.location.replace(url.href)
    })
    workers.addEventListener('controllerchange', check)
    document.addEventListener('visibilitychange', check)
    document.addEventListener('focusout', () => setTimeout(check))
    window.addEventListener('pageshow', check)
    window.addEventListener('online', check)
    window.setInterval(check, interval)
    check()
  }).catch(() => {})
}
