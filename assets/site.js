const $ = selector => document.querySelector(selector)
const title = document.title
const menu = $('#menu')
const root = document.documentElement
const vi = () => root.lang === 'vi'
const label = (el, en, vn) => el.setAttribute('aria-label', vi() ? vn : en)
function toggleMenu(open) {
  $('.top').classList.toggle('open', open)
  menu.setAttribute('aria-expanded', open)
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') === 'false')
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.top.open')) {
    toggleMenu(false)
    menu.focus()
  }
})
function language(lang) {
  root.lang = lang === 'vi' ? 'vi' : 'en'
  document.title = vi() ? document.body.dataset.title : title
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.lang === root.lang))
  document.querySelectorAll('a[href*=".html"],.logo').forEach(a => a.search = '?lang=' + root.lang)
  if ($('#steps')) refresh()
}
const requested = new URLSearchParams(location.search).get('lang')
let preferred
try { preferred = localStorage.getItem('hammy.lang') } catch {}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
  language(b.lang)
  try { localStorage.setItem('hammy.lang', b.lang) } catch {}
  history.replaceState(null, '', '?lang=' + b.lang + location.hash)
})

const works = [
  ['wave', 'The wave', 'Sóng biển'], ['fuji', 'Mount Fuji', 'Núi Phú Sĩ'],
  ['blossom', 'Spring bloom', 'Hoa mùa xuân'], ['sunflowers', 'Sunflowers', 'Hướng dương'],
  ['brunch', 'Late breakfast', 'Bữa sáng muộn'], ['nap', 'Catnap', 'Giấc trưa']
]
let current = 1
const steps = $('#steps')
const sound = $('#sound')
const card = $('.card')
let showInk, timer
function refresh() {
  const n = Number(steps.value)
  const text = n.toLocaleString(root.lang) + (vi() ? ' / 3.000 bước' : ' / 3,000 steps')
  $('#total').textContent = text
  steps.setAttribute('aria-valuetext', text)
  $('.press').style.setProperty('--gap', Math.min(1, (3000 - n) / 1200))
  $('.press').classList.toggle('finished', n === 3000)
  $('#print span[lang=en]').textContent = n === 3000 ? 'Print again' : 'Try a print'
  $('#print span[lang=vi]').textContent = n === 3000 ? 'In lại' : 'In thử một bức'
  if (showInk) showInk(n / 600)
  label(sound, 'Paper sounds', 'Âm thanh giấy')
  label(card, 'Flip postcard', 'Lật bưu thiếp')
  label($('#prev'), 'Previous print', 'Tranh trước')
  label($('#next'), 'Next print', 'Tranh tiếp')
  $('#caption').textContent = works[current][vi() ? 2 : 1]
}
language(requested || preferred || navigator.language.split('-')[0])

if (steps) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const mask = new Image()
  mask.onload = () => {
    const canvas = $('canvas')
    const ctx = canvas.getContext('2d')
    const {width, height} = canvas
    // The app stores five ink bits per pixel and a 330 px registration margin.
    ctx.drawImage(mask, 330, 330, width, height, 0, 0, width, height)
    const bits = ctx.getImageData(0, 0, width, height).data
    const paper = ctx.createImageData(width, height)
    const pixels = paper.data
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = 255
      pixels[i+1] = 250
      pixels[i+2] = 236
    }
    showInk = count => {
      const printed = [0, 1, 3, 19, 23, 31][count]
      for (let i = 0; i < bits.length; i += 4) {
        pixels[i+3] = (bits[i] & ~printed) ? (count ? 145 : 232) : 0
      }
      ctx.putImageData(paper, 0, 0)
    }
    refresh()
  }
  mask.src = 'assets/artwork/plates.png'
  const sounds = {}
  function play(name) {
    if (sound.getAttribute('aria-pressed') !== 'true') return
    const clip = sounds[name] ||= new Audio('assets/sounds/' + name + '.wav')
    clip.volume = .35
    clip.currentTime = 0
    clip.play().catch(() => {})
  }
  sound.onclick = () => {
    sound.setAttribute('aria-pressed', sound.getAttribute('aria-pressed') !== 'true')
    play('snap')
  }
  function printStep() {
    refresh()
    play(steps.value === '3000' ? 'peel' : 'colour')
  }
  steps.oninput = () => {
    clearTimeout(timer)
    printStep()
  }
  $('#print').onclick = () => {
    clearTimeout(timer)
    if (steps.value === '3000') steps.value = 0
    function advance() {
      steps.value = reduced.matches ? 3000 : Number(steps.value) + 600
      printStep()
      if (steps.value !== '3000') timer = setTimeout(advance, 480)
    }
    advance()
  }
  card.onclick = $('.flip').onclick = () => {
    const flipped = card.getAttribute('aria-pressed') !== 'true'
    card.setAttribute('aria-pressed', flipped)
    $('.back').setAttribute('aria-hidden', !flipped)
    $('.front').setAttribute('aria-hidden', flipped)
    label(card, flipped ? $('.back span[lang=en]').textContent : 'Flip postcard', flipped ? $('.back span[lang=vi]').textContent : 'Lật bưu thiếp')
    play('peel')
  }
  function browse(delta) {
    current = (current + delta + works.length) % works.length
    document.querySelectorAll('.frames img').forEach((img, i) => {
      img.src = 'assets/artwork/' + works[(current + i - 1 + works.length) % works.length][0] + '.webp'
    })
    if (!reduced.matches) $('.frames').animate([{transform:'translateX(' + delta * 36 + 'px)', opacity:.65}, {}], 350)
    $('#caption').textContent = works[current][vi() ? 2 : 1]
    play('snap')
  }
  $('#prev').onclick = () => browse(-1)
  $('#next').onclick = () => browse(1)
}
