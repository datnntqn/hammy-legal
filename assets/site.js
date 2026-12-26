const $ = selector => document.querySelector(selector)
const title = document.title
const root = document.documentElement
const vi = () => root.lang === 'vi'
let refresh = () => {}
function language(lang) {
  root.lang = lang === 'vi' ? 'vi' : 'en'
  document.title = vi() ? document.body.dataset.title : title
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.lang === root.lang))
  document.querySelectorAll('a[href*=".html"],.logo').forEach(a => a.search = '?lang=' + root.lang)
  refresh()
}
const requested = new URLSearchParams(location.search).get('lang')
let preferred
try { preferred = localStorage.getItem('hammy.lang') } catch {}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
  language(b.lang)
  try { localStorage.setItem('hammy.lang', b.lang) } catch {}
  try { history.replaceState(null, '', '?lang=' + b.lang + location.hash) } catch {}
})
language(requested || preferred || navigator.language.split('-')[0])
if ($('.press')) studio()

function studio() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // The app's plates: five ink bits per pixel, 330 px of spare picture around the 1236 × 1648 page.
  const W = 1236, H = 1648, M = 330
  const inks = [[255,203,92], [240,130,58], [61,159,160], [201,67,79], [39,28,61]]
  const names = [['yellow','vàng'], ['orange','cam']]
  const press = $('.press'), paper = $('#paper'), sheet = $('#sheet'), help = $('#help'), sound = $('#sound'), card = $('.card')
  // Teal, red and plum are already down. Orange and yellow are left to line up.
  const starts = {1: {x: -150, y: 95}, 0: {x: 165, y: -120}}
  let layers, todo, at, pull, phase, moving = 0
  const colours = inks.map(c => `rgb(${c})`)
  /** Runs once, when the element is first well inside the window. */
  const seen = (el, run) => new IntersectionObserver((e, me) => {
    if (e.some(x => x.isIntersecting)) { me.disconnect(); run() }
  }, {threshold: .35}).observe(el)

  // The headline hops in, letter by letter.
  if (!still) document.querySelectorAll('h1 span').forEach(h => {
    let i = 0
    const words = h.textContent.split(' ')
    h.setAttribute('aria-label', h.textContent)
    h.setAttribute('role', 'text')
    h.innerHTML = words.map(w => `<u aria-hidden="true">${[...w.normalize('NFC')].map(c => `<s style="--i:${i++}">${c}</s>`).join('')}</u>`).join(' ')
  })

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

  refresh = () => {
    const l = vi() ? 1 : 0
    const n = todo?.[0]
    $('#say').textContent = phase === 'peel' ? ['Pull up the right corner to peel', 'Kéo góc phải lên để bóc giấy'][l]
      : phase === 'done' ? ['Peeled. In the app it goes into your calendar.', 'Bóc xong. Trong app, tranh được cất vào lịch.'][l]
      : n === undefined ? '' : [`Drag the ${names[n][0]} layer into place`, `Kéo lớp ${names[n][1]} vào cho khớp hình`][l]
    help.textContent = phase === 'peel' ? ['Peel for me', 'Bóc giúp'][l] : phase === 'done' ? ['Print it again', 'In lại'][l] : ['Line it up for me', 'Khớp giúp'][l]
    $('.chips').innerHTML = inks.map((c, i) => `<i style="--c:rgb(${c})" class="${phase === 'line' && i === n ? 'now' : todo?.includes(i) ? '' : 'ok'}"></i>`).join('')
    $('.day').innerHTML ||= inks.map(() => '<div><canvas width="360" height="480" aria-hidden="true"></canvas><span></span></div>').join('')
    document.querySelectorAll('.day span').forEach((s, i) => s.textContent = ((i + 1) * 600).toLocaleString(root.lang))
    walk()
    sound.setAttribute('aria-label', ['Paper sounds', 'Âm thanh giấy'][l])
    card.setAttribute('aria-label', ['Turn the print over', 'Lật mặt sau bức tranh'][l])
    if (phase === 'peel') face()
  }

  function draw() {
    const c = paper.getContext('2d'), k = paper.width / W
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#fdfcf8'
    c.fillRect(0, 0, paper.width, paper.height)
    c.globalCompositeOperation = 'multiply'
    layers.forEach((l, i) => {
      const p = todo.includes(i) ? at[i] : {x: 0, y: 0}
      c.drawImage(l, (p.x - M) * k, (p.y - M) * k)
    })
  }

  /** Runs step(0…1) over some milliseconds. */
  function glide(ms, step, end) {
    const mine = ++moving, from = performance.now()
    const tick = now => {
      if (mine !== moving) return
      const t = still ? 1 : Math.min(1, (now - from) / ms)
      step(1 - (1 - t) ** 3)
      if (t < 1) requestAnimationFrame(tick)
      else end?.()
    }
    requestAnimationFrame(tick)
  }

  function land() {
    todo.shift()
    draw()
    play('snap')
    if (!todo.length) {
      phase = 'peel'
      setTimeout(cover, still ? 0 : 350)
    }
    refresh()
  }
  function lineUp() {
    const i = todo[0], from = at[i]
    glide(420, t => { at[i] = {x: from.x * (1 - t), y: from.y * (1 - t)}; draw() }, land)
  }

  function begin() {
    moving++
    phase = 'line'
    todo = [1, 0]
    at = {1: {...starts[1]}, 0: {...starts[0]}}
    press.classList.remove('done')
    paper.hidden = false
    sheet.hidden = true
    draw()
    refresh()
  }

  // Lining up and peeling, with one finger or the mouse.
  let grab
  press.onpointerdown = e => {
    if (!layers || phase === 'done') return
    press.setPointerCapture(e.pointerId)
    moving++
    grab = {x: e.clientX, y: e.clientY, from: phase === 'peel' ? {...pull} : {...at[todo[0]]}, phase}
  }
  press.onpointermove = e => {
    if (!grab || grab.phase !== phase) return
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y
    if (phase === 'line') {
      const k = W / paper.clientWidth, i = todo[0]
      at[i] = {x: grab.from.x + dx * k, y: grab.from.y + dy * k}
      if (Math.hypot(at[i].x, at[i].y) < 26) { grab = null; land() } else draw()
    } else {
      pull = {x: Math.max(2, grab.from.x - dx * 1.25), y: Math.max(2, grab.from.y - dy * 1.25)}
      if (progress() > .82) peelOff(); else bend()
    }
  }
  press.onpointerup = press.onpointercancel = () => {
    if (!grab) return
    grab = null
    if (phase !== 'peel') return
    if (progress() > .36) return peelOff()
    const from = pull, to = rest()
    glide(300, t => { pull = {x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t}; bend() })
  }
  help.onclick = () => {
    if (!layers) return
    if (phase === 'line') lineUp()
    else if (phase === 'peel') peelOff()
    else begin()
  }

  // The app's own paper shader (Peel.metal), in WebGL.
  const gl = sheet.getContext('webgl', {premultipliedAlpha: true})
  const front = document.createElement('canvas')
  let at$ = {}
  if (gl) {
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s }
    const program = gl.createProgram()
    gl.attachShader(program, make(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, `precision highp float;
      uniform vec2 size,pull,view;uniform float room,border,unit;uniform sampler2D face,art;
      const float PI=3.14159265;
      float outside(vec2 p){vec2 d=abs(p-size/2.)-size/2.;return length(max(d,0.))+min(max(d.x,d.y),0.);}
      vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
      void main(){
        vec2 p=vec2(gl_FragCoord.x,view.y-gl_FragCoord.y)/unit-room;
        float d=length(pull);vec2 n=pull/d;
        float R=min(26.,d/PI*.8);
        vec2 fold=size-n*(d+PI*R)/2.;
        float s=dot(p-fold,n);
        vec4 color=vec4(0.);
        if(s<=0.&&outside(p)<0.)color=vec4(texture2D(face,p/size).rgb,1.);
        vec2 above=p+n*((s<=0.?PI*R-s:PI*R/2.)-s);
        float gap=outside(above),lift=clamp(d/60.,0.,1.);
        float shadow=s<=0.?.30*exp(-max(gap,0.)/12.):.42*exp(-max(s-R,0.)/(8.+R))*(1.-smoothstep(-6.,24.,gap))*(1.-smoothstep(0.,30.,outside(p)));
        color=over(vec4(vec3(.20,.11,.05)*shadow*lift,shadow*lift),color);
        if(s<R){
          float x=max(s,0.)/R;
          if(s>0.){
            vec2 q=p+n*(R*asin(x)-s);
            float c=1.-smoothstep(-.4,.4,outside(q));
            color=over(vec4(texture2D(face,clamp(q/size,.002,.998)).rgb*(1.-.45*x),1.)*c,color);
          }
          float along=s<=0.?PI*R-s:R*(PI-asin(x));
          vec2 q=p+n*(along-s);
          float c=1.-smoothstep(-.4,.4,outside(q));
          if(c>0.){
            vec3 back=vec3(1.,.975,.91);
            vec2 uv=(q-border)/(size-2.*border);
            if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))back=mix(back,texture2D(art,uv).rgb,.15);
            float light=s<=0.?1.-.10*exp(s/26.):.60+.30*sqrt(1.-x*x)+.12*exp(-pow((x-.42)/.2,2.));
            color=over(vec4(min(back*light,1.),1.)*c,color);
          }
        }
        gl_FragColor=color;
      }`))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    for (const u of ['size','pull','view','room','border','unit','face','art']) at$[u] = gl.getUniformLocation(program, u)
    gl.uniform1i(at$.art, 1)
  }
  function texture(unit, source) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture[unit] ||= gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  }
  // Sizes in points of a 440 pt wide phone, as in the app.
  const size = {x: 440, y: 440 * 4 / 3}, room = 130, border = 9
  const rest = () => ({x: 62, y: 78})
  const progress = () => { const d = Math.hypot(pull.x, pull.y); return d * d / 2 / (size.x * pull.x + size.y * pull.y) }

  /** Today's calendar sheet. */
  function face() {
    const c = front.getContext('2d'), now = new Date(), day = now.getDay()
    front.width = 880
    front.height = 880 * 4 / 3
    c.fillStyle = '#f0f1ec'
    c.fillRect(0, 0, front.width, front.height)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 9 ? '#d9dad230' : '#7a6b4a22'
      c.fillRect(Math.random() * 880, Math.random() * 1174, i % 9 ? 3 : 9, 2)
    }
    c.fillStyle = day === 0 ? '#c8202f' : day === 6 ? '#0b6b3e' : '#17231f'
    c.textAlign = 'center'
    const text = (o) => now.toLocaleDateString(root.lang, o)
    c.font = '700 36px -apple-system,Helvetica,Arial,sans-serif'
    c.fillText(text({month: 'long', year: 'numeric'}), 440, 96)
    c.font = '900 620px Phudu'
    c.fillText(now.getDate(), 440, 800, 780)
    c.font = '900 84px Phudu'
    c.fillText(text({weekday: 'long'}).toUpperCase(), 440, 980, 780)
    if (gl) { texture(0, front); bend() }
  }
  function bend() {
    if (!gl || sheet.hidden) return
    const dpr = Math.min(2, devicePixelRatio), k = press.clientWidth / size.x
    const w = Math.round((size.x + 2 * room) * k * dpr), h = Math.round((size.y + 2 * room) * k * dpr)
    if (sheet.width !== w || sheet.height !== h) {
      sheet.width = w
      sheet.height = h
      sheet.style.cssText = `left:${-room * k}px;top:${-room * k}px;width:${w / dpr}px;height:${h / dpr}px`
    }
    gl.viewport(0, 0, w, h)
    gl.uniform2f(at$.size, size.x, size.y)
    gl.uniform2f(at$.pull, pull.x, pull.y)
    gl.uniform2f(at$.view, w, h)
    gl.uniform1f(at$.room, room)
    gl.uniform1f(at$.border, border)
    gl.uniform1f(at$.unit, k * dpr)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  async function cover() {
    if (!gl) return finish()
    await document.fonts.load('900 80px Phudu').catch(() => {})
    if (phase !== 'peel') return
    paper.hidden = true
    sheet.hidden = false
    pull = {x: 2, y: 2}
    texture(1, $('.press img'))
    face()
    play('colour')
    glide(700, t => { pull = {x: 2 + (rest().x - 2) * t, y: 2 + (rest().y - 2) * t}; bend() })
  }
  function peelOff() {
    grab = null
    play('peel')
    const from = pull, k = 1.2 / progress()
    glide(still ? 0 : 650, t => { pull = {x: from.x * (1 + (k - 1) * t), y: from.y * (1 + (k - 1) * t)}; bend() }, finish)
  }
  function finish() {
    phase = 'done'
    sheet.hidden = paper.hidden = true
    press.classList.add('done')
    refresh()
    party()
  }
  /** Petals in the picture's inks, then the cat goes on sleeping. */
  function party() {
    if (still) return
    const throwOne = (cls, text, frames, time) => {
      const el = Object.assign(document.createElement('i'), {className: 'fly ' + cls, textContent: text})
      press.append(el)
      el.animate(frames, {fill: 'both', ...time}).onfinish = () => el.remove()
      return el
    }
    const w = press.clientWidth
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, d = w * (.35 + Math.random() * .5), x = Math.cos(a) * d, y = Math.sin(a) * d - w * .15, t = Math.random() * 360
      throwOne('petal', '', [
        {transform: `translate(0,0) rotate(${t}deg) scale(0)`, easing: 'cubic-bezier(.1,.8,.3,1)'},
        {transform: `translate(${x}px,${y}px) rotate(${t + 200}deg) scale(1)`, opacity: 1, offset: .35, easing: 'ease-in'},
        {transform: `translate(${x + 30 - Math.random() * 60}px,${y + w * .7}px) rotate(${t + 560}deg) scale(.8)`, opacity: 0}
      ], {duration: 2000 + Math.random() * 1100}).style.background = i % 6 ? colours[i % 4] : '#fff'
    }
    for (let i = 0; i < 9; i++) throwOne('zed', 'z', [
      {transform: 'translate(0,0) scale(.4)', opacity: 0}, {opacity: 1, offset: .25},
      {transform: `translate(${w * .13}px,${-w * .24}px) scale(1.2)`, opacity: 0}
    ], {duration: 2600, delay: 700 + i * 900})
  }
  addEventListener('resize', () => phase === 'peel' && bend())

  // The card leans towards the pointer.
  if (!still) {
    card.onpointermove = e => {
      const b = card.getBoundingClientRect()
      card.style.transform = `perspective(900px) rotateY(${((e.clientX - b.x) / b.width - .5) * 16}deg) rotateX(${(.5 - (e.clientY - b.y) / b.height) * 12}deg)`
    }
    card.onpointerleave = () => card.style.transform = ''
  }

  // The photo becomes a print, one ink after the other. Tap to see it again.
  const stack = $('.stack')
  let turn
  function develop() {
    clearInterval(turn)
    const show = n => {
      ;[...stack.children].forEach((img, i) => img.style.opacity = i <= n ? 1 : 0)
      document.querySelectorAll('.pair .inks i').forEach((c, i) => c.classList.toggle('off', i > n))
    }
    let n = still ? 5 : 0
    show(n)
    if (!still) turn = setInterval(() => { show(++n); if (n >= 5) clearInterval(turn) }, 650)
  }
  stack.onclick = develop
  seen(stack, develop)

  // Scrolling is walking: the cat crosses the window while the page goes by.
  const trail = $('.trail'), cat = $('.cat'), paw = trail.innerHTML
  let steps = -1, resting
  function walk() {
    const long = root.scrollHeight - innerHeight, p = long > 0 ? Math.min(1, Math.max(0, scrollY / long)) : 0
    const wide = innerWidth - cat.offsetWidth - 16, gap = innerWidth < 760 ? 22 : 34, count = Math.floor(wide / gap)
    if (trail.childElementCount !== count) {
      trail.innerHTML = paw.repeat(count)
      ;[...trail.children].forEach((e, i) => { e.style.left = 8 + i * gap + 'px'; e.style.setProperty('--c', colours[Math.floor(i / count * 5)]) })
    }
    const x = 8 + p * wide, now = p > .995 ? 3000 : Math.round(p * 300) * 10
    cat.style.setProperty('--x', x + 'px')
    ;[...trail.children].forEach((e, i) => e.classList.toggle('hit', 8 + i * gap < x - 4))
    if (steps >= 0 && now !== steps) {
      cat.style.setProperty('--f', now > steps ? 1 : -1)
      cat.classList.add('go')
      clearTimeout(resting)
      resting = setTimeout(() => cat.classList.remove('go'), 160)
    }
    steps = now
    cat.classList.toggle('asleep', now === 3000)
    cat.classList.toggle('home-spot', now < 10)
    // Kept inside the window at both ends.
    const label = cat.querySelector('b'), half = label.offsetWidth / 2, mid = x + cat.offsetWidth / 2
    label.textContent = now < 10 ? (vi() ? 'Cuộn để đi bộ cùng mình' : 'Scroll to walk with me') : now.toLocaleString(root.lang) + (vi() ? ' bước' : ' steps')
    label.style.marginLeft = Math.max(0, 8 + half - mid) - Math.max(0, mid + half + 8 - innerWidth) + 'px'
  }
  addEventListener('scroll', () => requestAnimationFrame(walk), {passive: true})
  addEventListener('resize', walk)

  card.onclick = $('.flip').onclick = () => {
    const flipped = card.getAttribute('aria-pressed') !== 'true'
    card.setAttribute('aria-pressed', flipped)
    $('.back').setAttribute('aria-hidden', !flipped)
    $('.front').setAttribute('aria-hidden', flipped)
    play('peel')
  }

  const plates = new Image()
  plates.onload = () => {
    const w = plates.width, h = plates.height
    const full = Object.assign(document.createElement('canvas'), {width: w, height: h})
    const c = full.getContext('2d', {willReadFrequently: true})
    c.drawImage(plates, 0, 0)
    const bits = c.getImageData(0, 0, w, h).data, one = c.createImageData(w, h)
    paper.width = Math.min(W, 2 * Math.round(paper.clientWidth * Math.min(2, devicePixelRatio) / 2)) || 824
    paper.height = paper.width * 4 / 3
    const k = paper.width / W
    layers = inks.map((ink, i) => {
      for (let p = 0; p < bits.length; p += 4) {
        one.data[p] = ink[0]
        one.data[p+1] = ink[1]
        one.data[p+2] = ink[2]
        one.data[p+3] = bits[p] >> i & 1 ? 255 : 0
      }
      c.putImageData(one, 0, 0)
      const small = Object.assign(document.createElement('canvas'), {width: Math.round(w * k), height: Math.round(h * k)})
      const s = small.getContext('2d')
      s.imageSmoothingQuality = 'high'
      s.drawImage(full, 0, 0, small.width, small.height)
      return small
    })
    begin()
    // The day in five pictures: a trace of the darkest ink, then one more colour every 600 steps.
    document.querySelectorAll('.day canvas').forEach((day, n) => {
      const d = day.getContext('2d'), z = day.width / W, w = day.width, h = day.height
      const put = (i, alpha) => { d.globalAlpha = alpha; d.drawImage(layers[i], -M * z, -M * z, plates.width * z, plates.height * z) }
      // The newest ink rises over the others like water, t from 0 to 1.
      const fill = (t, time) => {
        d.globalCompositeOperation = 'source-over'
        d.globalAlpha = 1
        d.fillStyle = '#fdfcf8'
        d.fillRect(0, 0, w, h)
        d.globalCompositeOperation = 'multiply'
        if (n < 4 || t < 1) put(4, .24 * (n < 4 ? 1 : 1 - t))
        for (let i = 0; i < n; i++) put(i, 1)
        d.save()
        d.beginPath()
        d.moveTo(0, h)
        for (let x = 0; x <= w; x += 12) d.lineTo(x, h - t * (h + 24) + 12 + Math.sin(x / 34 + time / 150) * 10 * (t < 1 ? 1 : 0))
        d.lineTo(w, h)
        d.clip()
        put(n, 1)
        d.restore()
      }
      if (still) return fill(1.1, 0)
      fill(0, 0)
      seen(day, () => {
        const from = performance.now() + n * 420
        const tick = now => {
          const t = Math.min(1, Math.max(0, (now - from) / 1100))
          fill(t < 1 ? t : 1.1, now)
          if (t < 1) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
    })
  }
  phase = 'line'
  refresh()
  plates.src = 'assets/artwork/plates.png'
}
