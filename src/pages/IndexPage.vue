<template>
  <q-page class="upn-page q-pa-md">
    <div class="row q-col-gutter-md">
      <div class="col-12 col-md-8">
        <div class="row q-col-gutter-md">
          <div v-for="group in groups" :key="group.title" :class="group.class">
            <q-card flat bordered class="full-height">
              <q-card-section class="q-pb-none">
                <div class="text-subtitle1 text-weight-medium row items-center no-wrap">
                  <q-icon :name="group.icon" color="secondary" size="sm" class="q-mr-sm" />
                  {{ group.title }}
                </div>
              </q-card-section>
              <q-card-section class="row q-col-gutter-x-sm">
                <div v-for="f in group.fields" :key="f.key" :class="f.class || 'col-12'">
                  <q-input
                    v-if="f.max"
                    v-model="upn[f.key]"
                    :label="f.label"
                    filled
                    clearable
                    :error="isTruncated(f)"
                    :error-message="`Največ ${f.max} znakov – v QR kodi bo vrednost skrajšana`"
                    :color="isOutOfStandard(f) ? 'orange-8' : undefined"
                  >
                    <template v-if="isOutOfStandard(f)" #append>
                      <q-icon name="warning" color="orange-8" />
                    </template>
                    <template v-if="isOutOfStandard(f)" #hint>
                      <span class="text-orange-9">Presega standard (največ {{ f.max }} znakov)</span>
                    </template>
                    <template #counter>
                      <span :class="{ 'text-orange-9': isOutOfStandard(f), 'text-negative': isTruncated(f) }">
                        {{ len(f) }}/{{ f.max }}
                      </span>
                    </template>
                  </q-input>
                  <q-input
                    v-else-if="f.key === 'date'"
                    v-model="upn.date"
                    :label="f.label"
                    mask="##.##.####"
                    filled
                    clearable
                    hide-bottom-space
                    class="q-pb-md"
                  >
                    <template #append>
                      <q-icon name="event" class="cursor-pointer">
                        <q-popup-proxy transition-show="scale" transition-hide="scale">
                          <q-date v-model="upn.date" mask="DD.MM.YYYY">
                            <div class="row items-center justify-end">
                              <q-btn v-close-popup label="Zapri" color="primary" flat />
                            </div>
                          </q-date>
                        </q-popup-proxy>
                      </q-icon>
                    </template>
                  </q-input>
                  <q-input
                    v-else-if="f.key === 'koda'"
                    v-model="upn.koda"
                    :label="f.label"
                    mask="AAAA"
                    filled
                    clearable
                    hide-bottom-space
                    class="q-pb-md"
                  />
                  <q-input
                    v-else-if="f.key === 'znesek'"
                    v-model="upn.znesek"
                    :label="f.label"
                    mask="#,##"
                    fill-mask="0"
                    reverse-fill-mask
                    filled
                    clearable
                    suffix="EUR"
                    hide-bottom-space
                    class="q-pb-md"
                  />
                </div>
              </q-card-section>
            </q-card>
          </div>

          <div class="col-12">
            <q-card flat bordered :class="upn.nonStandard ? 'bg-orange-1' : ''">
              <q-item tag="label" class="q-py-md">
                <q-item-section avatar>
                  <q-toggle v-model="upn.nonStandard" color="orange-8" />
                </q-item-section>
                <q-item-section>
                  <q-item-label>Dovoli vrednosti izven standarda</q-item-label>
                  <q-item-label caption>
                    Polja se ne skrajšajo na dolžine, ki jih določa standard UPN QR (npr. 33 znakov za ime prejemnika).
                    Nekatere bančne aplikacije take kode morda ne bodo prebrale.
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-card>
          </div>
        </div>
      </div>

      <div class="col-12 col-md-4">
        <q-card flat bordered class="qr-card">
          <q-card-section class="column items-center">
            <div class="qr-frame">
              <img v-if="src" :src="src" :style="{ width: `${size}px` }" class="qr-img" id="qr" alt="UPN QR koda" />
            </div>
            <div class="full-width row items-center no-wrap q-mt-md">
              <q-icon name="photo_size_select_large" color="grey-7" class="q-mr-sm" />
              <q-slider v-model="size" :min="150" :max="800" :step="10" color="secondary" label />
            </div>
            <q-btn v-if="src" icon="save" label="Shrani" @click="save" color="secondary" unelevated class="full-width q-mt-sm" />
          </q-card-section>

          <q-banner v-if="outOfStandard.length" class="bg-orange-1 text-orange-10" dense>
            <template #avatar>
              <q-icon name="warning" color="orange-8" />
            </template>
            <div class="text-weight-medium">QR koda ne ustreza standardu UPN QR</div>
            <ul class="q-my-xs q-pl-md">
              <li v-for="f in outOfStandard" :key="f.key">{{ f.label }}: {{ len(f) }} znakov (največ {{ f.max }})</li>
            </ul>
            <div class="text-caption">Nekatere bančne aplikacije take kode morda ne bodo prebrale. Preverite jo pred uporabo.</div>
          </q-banner>

          <q-banner v-else-if="truncated.length" class="bg-red-1 text-red-10" dense>
            <template #avatar>
              <q-icon name="content_cut" color="negative" />
            </template>
            <div class="text-weight-medium">Nekatere vrednosti so skrajšane</div>
            <ul class="q-my-xs q-pl-md">
              <li v-for="f in truncated" :key="f.key">{{ f.label }}: {{ len(f) }} → {{ f.max }} znakov</li>
            </ul>
            <template #action>
              <q-btn flat dense color="negative" label="Dovoli vrednosti izven standarda" @click="upn.nonStandard = true" />
            </template>
          </q-banner>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script>
import { Encoder, ErrorCorrectionLevel } from '@nuintun/qrcode'

// Field lengths as defined by the UPN QR standard (ZBS), section 5.2.
const FIELDS = {
  name: { label: 'Ime plačnika', max: 33 },
  naslov: { label: 'Naslov plačnika', max: 33 },
  posta: { label: 'Pošta in kraj plačnika', max: 33 },
  prejemnik: { label: 'Ime prejemnika', max: 33 },
  prnaslov: { label: 'Naslov prejemnika', max: 33 },
  prposta: { label: 'Pošta in kraj prejemnika', max: 33 },
  trr: { label: 'TRR (IBAN)', max: 34, compact: true, class: 'col-12 col-sm-7' },
  ref: { label: 'Referenca', max: 26, compact: true, class: 'col-12 col-sm-5' },
  znesek: { label: 'Znesek', class: 'col-12 col-sm-4' },
  koda: { label: 'Koda namena', class: 'col-6 col-sm-3' },
  date: { label: 'Rok plačila', class: 'col-6 col-sm-5' },
  namen: { label: 'Namen', max: 42 }
}

const field = key => ({ key, ...FIELDS[key] })
const LIMITED = Object.keys(FIELDS).filter(k => FIELDS[k].max).map(field)

export default {
  data: () => ({
    src: null,
    upn: {
      prejemnik: null,
      name: null,
      naslov: null,
      prnaslov: null,
      posta: null,
      prposta: null,
      date: null,
      trr: null,
      ref: 'SI99',
      znesek: 0,
      koda: 'GDSV',
      namen: null,
      nonStandard: false
    },
    groups: [
      { title: 'Plačnik', icon: 'person', class: 'col-12 col-sm-6', fields: ['name', 'naslov', 'posta'].map(field) },
      { title: 'Prejemnik', icon: 'storefront', class: 'col-12 col-sm-6', fields: ['prejemnik', 'prnaslov', 'prposta'].map(field) },
      { title: 'Plačilo', icon: 'payments', class: 'col-12', fields: ['trr', 'ref', 'znesek', 'koda', 'date', 'namen'].map(field) }
    ],
    size: 250,
    importing: false
  }),
  created () {
    try {
      const cache = JSON.parse(decodeURIComponent(localStorage.getItem('upn')))
      if (cache) {
        this.upn = {
          ...this.upn,
          ...cache
        }
      }
    } catch (e) {
      console.warn(e)
    }
    try {
      const upn = JSON.parse(decodeURIComponent(this.$route.query.upn))
      this.upn = {
        ...this.upn,
        ...upn
      }
    } catch (e) {
      console.warn(e)
    }
  },
  computed: {
    outOfStandard () {
      return this.upn.nonStandard ? LIMITED.filter(f => this.len(f) > f.max) : []
    },
    truncated () {
      return this.upn.nonStandard ? [] : LIMITED.filter(f => this.len(f) > f.max)
    },
    qr () {
      const v = key => this.clip(key, this.value(key))
      const fields = [
        'UPNQR', // 1. Vodilni slog 5 Konstanta »UPNQR«.
        '', // 2. IBAN plačnika Prazno.
        '', // 3. Polog Prazno.
        '', // 4. Dvig Prazno.
        '', // 5. Referenca plačnika Prazno.
        v('name'), // 6. Ime plačnika Obvezno (*). Brez vodilnih ali sledečih presledkov. Max 33 znakov
        v('naslov'), // 7. Ulica in št. plačnika 33 Obvezno (*). Brez vodilnih ali sledečih presledkov.
        v('posta'), // 8. Kraj plačnika 33 Obvezno (*). Brez vodilnih ali sledečih presledkov.
        String(Math.floor(Number(`${this.upn.znesek || 0}`.replace(',', '.')) * 100)).padStart(11, '0'), // 9. Znesek 11 Obvezno (**). Enajst cifer.
        '', // 10. Datum plačila Prazno.
        '', // 11. Nujno Prazno.
        (this.upn.koda || '').replace(/[^A-Z]/g, '').substring(0, 4).toUpperCase(), // 12. Koda namena 4 Obvezno. Štiri velike črke (A-Z).
        v('namen'), // 13. Namen plačila 42 Obvezno. Brez vodilnih ali sledečih presledkov.
        (this.upn.date || '').trim().substring(0, 10), // 14. Rok plačila 10 Poljubno. Format »DD.MM.LLLL« ali prazno.
        v('trr').toUpperCase(), // 15. IBAN prejemnika 34 Obvezno. Brez formatiranja (brez vmesnih presledkov).
        v('ref').toUpperCase(), // 16. Referenca prejemnika 26 Obvezno. (4+22) Model in sklic skupaj brez presledkov.
        v('prejemnik'), // 17. Ime prejemnika 33 Obvezno. Brez vodilnih ali sledečih presledkov.
        v('prnaslov'), // 18. Ulica in št. prejemnika 33 Obvezno. Brez vodilnih ali sledečih presledkov.
        v('prposta') // 19. Kraj prejemnika 33 Obvezno. Brez vodilnih ali sledečih presledkov.
      ]
      // 20. Kontrolna vsota 3 Obvezno. Tri cifre.
      fields.push(String(19 + fields.reduce((a, v) => a + v.length, 0)).padStart(3, '0'), '')
      return fields.join('\n')
    }
  },
  methods: {
    // Value as it is written to the QR code, before length limits are applied.
    value (key) {
      const raw = String(this.upn[key] ?? '')
      return FIELDS[key].compact ? raw.replace(/\s+/g, '') : raw.trim()
    },
    // Applies the standard's length limit unless out-of-standard values are allowed.
    clip (key, val) {
      const { max } = FIELDS[key]
      return this.upn.nonStandard ? val : val.substring(0, max)
    },
    len (f) {
      return this.value(f.key).length
    },
    isOutOfStandard (f) {
      return !!this.upn.nonStandard && this.len(f) > f.max
    },
    isTruncated (f) {
      return !this.upn.nonStandard && this.len(f) > f.max
    },
    save () {
      const originalImage = document.getElementById('qr')
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')

      // export at the selected size, even if the image is shrunk to fit a small screen
      canvas.width = this.size + 30
      canvas.height = this.size + 30

      ctx.imageSmoothingEnabled = false
      ctx.drawImage(originalImage, 15, 15, this.size, this.size)

      ctx.strokeStyle = 'white'
      ctx.lineWidth = 30
      ctx.strokeRect(0, 0, canvas.width, canvas.height)

      const outputImage = new Image()
      outputImage.src = canvas.toDataURL('image/jpeg')

      outputImage.onload = function () {
        const link = document.createElement('a')
        link.href = outputImage.src
        link.download = 'qr.gif'
        link.click()
      }
    },
    gen () {
      const qrcode = new Encoder()
      qrcode.setEncodingHint(true)
      qrcode.setErrorCorrectionLevel(ErrorCorrectionLevel.H)
      qrcode.write(this.qr)

      qrcode.make()

      this.src = qrcode.toDataURL(1, 0)
    }
  },
  watch: {
    '$route.query.upn': {
      immediate: true,
      handler (v) {
        if (!v) {
          return
        }

        const current = encodeURIComponent(JSON.stringify(this.upn))
        if (v === current) {
          return
        }

        try {
          const upn = JSON.parse(decodeURIComponent(v))
          this.importing = true
          this.upn = {
            ...this.upn,
            ...upn
          }
        } catch (e) {
          console.warn(e)
        }
      }
    },
    upn: {
      immediate: true,
      deep: true,
      handler (v) {
        if (this.importing) {
          this.importing = false
          this.gen()
          return
        }

        const upn = encodeURIComponent(JSON.stringify(v))
        localStorage.setItem('upn', upn)
        this.$router.replace({
          name: 'qr',
          query: { upn }
        })

        this.gen()
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.upn-page {
  max-width: 1280px;
  margin: 0 auto;
}

.qr-card {
  position: sticky;
  top: 66px;
  overflow: hidden;
}

.qr-frame {
  max-width: 100%;
  overflow: hidden;
  line-height: 0;
}

.qr-img {
  display: block;
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
}
</style>
