// https://github.com/michael-ciniawsky/postcss-load-config

import autoprefixer from 'autoprefixer'

export default {
  plugins: [
    // https://github.com/postcss/autoprefixer
    // browsers are taken from package.json > browserslist
    autoprefixer()
  ]
}
