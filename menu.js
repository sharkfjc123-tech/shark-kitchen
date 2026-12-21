/* 小鲨鱼食堂 · 访客点菜。所有菜品都在网页里，选择仅在当前标签页中保存。 */
(() => {
  'use strict'
  const $ = selector => document.querySelector(selector)
  const all = selector => Array.from(document.querySelectorAll(selector))
  const viewer = $('#viewer'), cart = $('#cart'), order = $('#order')
  const cards = all('.tile').map(tile => ({
    tile, name: tile.querySelector('.dish-name').textContent,
    category: tile.dataset.category,
    photo: tile.dataset.photo, thumbnail: tile.querySelector('img').getAttribute('src'),
    recipe: tile.querySelector('template'), plus: tile.querySelector('.plus')
  }))
  const selected = new Set()
  const storage = 'shark:menu:' + location.pathname.replace(/index\.html$/, '')
  const tabs = all('.tabs button')
  const used = new Set()
  let current, opened, opener, pushed = false
  let previousDraw = null
  const svgNS = 'http://www.w3.org/2000/svg'
  function icon(name) {
    const svg = document.createElementNS(svgNS,'svg')
    const use = document.createElementNS(svgNS,'use')
    svg.setAttribute('aria-hidden','true')
    use.setAttribute('href','#icon-' + name)
    svg.appendChild(use)
    return svg
  }
  function label(button, name, text) {
    button.textContent = ''
    button.append(icon(name), text)
  }
  function restore() {
    try {
      const data = JSON.parse(sessionStorage.getItem(storage))
      if (!data || Date.now() - data.time > 86400000 || !Array.isArray(data.names)) return
      const byName = new Map(cards.map(d => [d.name, d]))
      for (const name of data.names) if (byName.has(name)) selected.add(byName.get(name))
    } catch (_) { /* 微信或隐私模式可能禁用存储 */ }
  }
  function sync() {
    const n = selected.size
    for (const d of cards) {
      const yes = selected.has(d)
      d.plus.setAttribute('aria-label', (yes ? '移除' : '想吃') + d.name)
      d.plus.setAttribute('aria-pressed', String(yes))
    }
    $('.basket-wrap').hidden = !n
    $('main').classList.toggle('with-cart', n > 0)
    $('#quantity').textContent = '已选 ' + n + ' 道菜'
    $('.draw-btn').disabled = n === cards.length
    $('.draw-btn span').textContent = n === cards.length ? '已选完' : '随机点菜'
  }
  function toggle(dish) {
    const added = !selected.delete(dish)
    if (added) selected.add(dish)
    used.clear()
    previousDraw = null
    sync()
    $('#notice').textContent = (added ? '已选' : '已移除') + dish.name + '，共选了' + selected.size + '道菜'
    try {
      if (!selected.size) sessionStorage.removeItem(storage)
      else sessionStorage.setItem(storage, JSON.stringify({names:Array.from(selected, d => d.name),time:Date.now()}))
    } catch (_) {}
  }
  function filter(button) {
    tabs.forEach(t => t.setAttribute('aria-pressed',String(t === button)))
    let count = 0
    for (const d of cards) {
      d.tile.hidden = button !== tabs[0] && button.textContent !== d.category
      if (!d.tile.hidden) count++
    }
    $('#count').textContent = count
    $('.gallery').classList.toggle('single',count === 1)
  }
  function failed(box) {
    box.classList.add('failed')
    box.textContent = ''
    box.append(icon('ImageOff'), '照片暂时没加载出来')
  }

  // In mobile browsers the system Back button should dismiss the top sheet first.
  function show(dialog, trigger) {
    dialog.scrollTop = 0
    if (opened) return
    opener = trigger
    opened = dialog
    document.documentElement.classList.add('has-dialog')
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else {
      $('.shade').hidden = false
      dialog.classList.add('fallback')
      dialog.setAttribute('open','')
      $('main').setAttribute('inert','')
      dialog.querySelector('button').focus()
    }
    if (window === window.top) {
      try {
        history.pushState({sharkPanel:true},'')
        pushed = true
      } catch (_) {}
    }
  }
  function close(fromBack = false) {
    if (!opened) return
    const dlg = opened
    opened = null
    if (typeof dlg.close === 'function' && !dlg.classList.contains('fallback')) dlg.close()
    else {
      dlg.removeAttribute('open')
      $('.shade').hidden = true
      $('main').removeAttribute('inert')
    }
    document.documentElement.classList.remove('has-dialog')
    if (opener && opener.offsetWidth && !opener.disabled) opener.focus({preventScroll:true})
    else if (current && current.plus.offsetWidth) current.plus.focus({preventScroll:true})
    else tabs[0].focus({preventScroll:true})
    if (pushed && !fromBack && history.state && history.state.sharkPanel) history.back()
    pushed = false
  }
  window.addEventListener('popstate',() => {
    if (opened) close(true)
  })
  document.addEventListener('keydown', e => {
    if (opened && e.key === 'Escape') { e.preventDefault(); close() }
  })
  for (const dialog of [viewer, cart]) {
    dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
    })
  }
  all('[data-close],.shade').forEach(el => el.addEventListener('click', () => close()))

  function view(dish, random = false, trigger = null) {
    current = dish
    viewer.classList.toggle('draw', random)
    $('#dish-title').textContent = dish.name
    $('.name-row span').textContent = dish.category === '未分类' ? '' : dish.category
    const cover = $('.cover')
    cover.classList.remove('failed')
    cover.textContent = ''
    const img = new Image()
    img.alt = dish.name
    let retry = dish.thumbnail !== dish.photo
    img.onerror = () => {
      if (!img.parentNode) return
      if (retry) { retry = false; img.src = dish.thumbnail }
      else failed(cover)
    }
    cover.appendChild(img)
    img.src = dish.photo
    const details = viewer.querySelector('details')
    details.open = false
    details.hidden = !dish.recipe
    all('.recipe').forEach(el => { el.textContent = '' })
    if (dish.recipe) {
      const body = random ? $('details .recipe') : $('.recipe.regular')
      body.appendChild(dish.recipe.content.cloneNode(true))
    }
    $('#again').hidden = cards.length - selected.size < 2
    const yes = selected.has(dish)
    if (random) label($('#toggle'),'Check','就吃这道')
    else label($('#toggle'),yes ? 'Minus' : 'Plus',yes ? '移出菜单' : '想吃这道菜')
    show(viewer,trigger)
  }
  function draw() {
    const pool = cards.filter(d => !selected.has(d))
    if (!pool.length) return
    let choices = pool.filter(d => !used.has(d))
    if (!choices.length) {
      used.clear()
      choices = pool.filter(d => pool.length === 1 || d !== previousDraw)
    }
    const d = choices[Math.floor(Math.random() * choices.length)]
    used.add(d)
    previousDraw = d
    view(d,true,$('.draw-btn'))
  }
  function fit() {
    if (!order.clientWidth) return
    order.style.height = 'auto'
    order.style.height = order.scrollHeight + 3 + 'px'
  }
  function renderCart(focusRow = -1) {
    const rows = $('#chosen')
    rows.textContent = ''
    const list = Array.from(selected)
    if (!list.length) { close(); return }
    list.forEach((dish,i) => {
      const row = document.createElement('div')
      row.className = 'cart-dish'
      const img = new Image()
      img.alt = ''
      img.src = dish.thumbnail
      img.onerror = () => { img.hidden = true }
      const name = document.createElement('strong')
      name.textContent = dish.name
      const remove = document.createElement('button')
      remove.className = 'round'
      remove.setAttribute('aria-label','移除' + dish.name)
      remove.appendChild(icon('Minus'))
      remove.onclick = () => {
        current = dish
        toggle(dish)
        renderCart(i)
      }
      row.append(img,name,remove)
      rows.appendChild(row)
    })
    const n = ['','一','两','三','四','五','六','七','八','九','十'][list.length] || String(list.length)
    const lines = list.map((dish,i) => (i+1) + '. ' + dish.name)
    order.value = ['小鲨鱼，下次想吃这' + n + '道菜 🍚', ...lines].join('\n')
    order.rows = list.length + 1
    label($('#copy'),'Copy','复制菜单')
    $('.copy-status').textContent = '复制后，在微信聊天框里粘贴发送。'
    if (focusRow >= 0) rows.children[Math.min(focusRow,list.length-1)].querySelector('button').focus({preventScroll:true})
    requestAnimationFrame(fit)
  }
  async function copy() {
    const text = order.value
    let done = false
    try { await navigator.clipboard.writeText(text); done = true } catch (_) {}
    if (opened !== cart || order.value !== text) return
    if (!done) {
      try { order.focus(); order.select(); order.setSelectionRange(0,text.length) } catch (_) {}
      try { done = document.execCommand('copy') } catch (_) {}
    }
    if (done) {
      label($('#copy'),'Check','已复制')
      $('.copy-status').textContent = '已复制，回到微信粘贴发送就好。'
    } else {
      $('.copy-status').textContent = '请长按上方文字选择复制，再粘贴到微信。'
      order.scrollIntoView({block:'center'})
    }
  }
  for (const d of cards) {
    const button = d.tile.querySelector('.dish')
    button.setAttribute('aria-haspopup','dialog')
    button.onclick = () => view(d,false,button)
    d.plus.onclick = () => toggle(d)
    const img = d.tile.querySelector('img')
    img.onerror = () => failed(d.tile.querySelector('.frame'))
    if (img.complete && !img.naturalWidth) img.onerror()
  }
  $('.brand').onclick = e => { e.preventDefault(); filter(tabs[0]); window.scrollTo(0,0) }
  tabs.forEach(button => { button.onclick = () => filter(button) })
  $('.draw-btn').onclick = $('#again').onclick = draw
  $('#toggle').onclick = () => {
    toggle(current)
    if (viewer.classList.contains('draw')) filter(tabs[0])
    close()
  }
  $('.basket').onclick = () => { renderCart(); show(cart,$('.basket')); fit() }
  $('#copy').onclick = copy
  window.addEventListener('resize',fit)
  restore()
  sync()
  filter(tabs[0])
})()

