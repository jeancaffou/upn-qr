export const updateParam = '_pwaUpdate'

// The app is a single page with hash routing: it starts at the scope root (or its index.html).
export function isStartPage (url) {
  return /\/(?:index\.html)?$/.test(url.pathname)
}

export const startupPages = ['src/layouts/MainLayout.vue', 'src/pages/IndexPage.vue']

export const navigationDenylist = [
  /\/__\//,
  /\.(?:js|json|webmanifest|txt|xml|png|jpe?g|svg|ico)(?:$|[?/])/
]
