const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('dialog')
let stored
try {
  stored = JSON.parse(localStorage.ararat || '{}')
} catch {
  stored = {}
}
const state = { level: 'A1', tests: {}, done: [], saved: [], days: {}, goal: 20, hints: true, ...stored }
const levels = {
  A1: 'Начальный',
  A2: 'Элементарный',
  B1: 'Средний',
  B2: 'Выше среднего',
  C1: 'Продвинутый',
  C2: 'Владение',
}
const codes = Object.keys(levels)
const courses = Object.fromEntries(codes.map((k) => [k, lessons.filter((l) => l.level === k)]))
if (!codes.includes(state.level)) state.level = 'A1'
const courseNow = () => courses[state.level]
const vocabulary = () => courseNow().flatMap((l) => l.words)
const unitFor = new Map(lessons.flatMap((l) => l.words.map((w) => [w, l])))
const wordIds = new Map(words.map((word, i) => [word, i]))
const unitNo = (l) => courses[l.level].indexOf(l) + 1
const save = () => {
  try {
    localStorage.ararat = JSON.stringify(state)
  } catch {
    notify('Браузер не разрешил сохранить прогресс.')
  }
}
const day = (offset = 0) => {
  let d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toLocaleDateString('sv-SE')
}
const xp = () => state.days[day()] || 0
const icon = (n) => icons[n] || ''
let tab = 0,
  filter = 0,
  q,
  installPrompt,
  timer,
  practiceSet = []
if ('voice' in state) {
  delete state.voice
  save()
}
let familyOnly = false
const familyLessons = lessons.filter(
  (l) => [4, 5, 24, 44, 45, 46, 54, 55].includes(l.id) || (l.id >= 8 && l.id < 24),
)
function levelBar() {
  return (
    '<div class="levels" role="group" aria-label="Уровень">' +
    codes
      .map((k, i) =>
        btn(
          'level ' + i,
          k + (state.tests[k]?.best >= 16 ? ' ✓' : ''),
          state.level === k ? 'active' : '',
          k + ' · ' + levels[k],
        ),
      )
      .join('') +
    '</div>'
  )
}
const btn = (action, text, cls = '', label = '') =>
  `<button class="${cls}" data-action="${action}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''}>${text}</button>`
const closeBtn = btn('close', icon('x'), 'plain', 'Закрыть')
function notify(t) {
  ;(modal.open ? modal : document.body).append($('#toast'))
  $('#toast').textContent = t
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').textContent = ''), 3500)
}
function show(html) {
  document.body.append($('#toast'))
  $('#toast').textContent = ''
  modal.innerHTML = html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function transcription(w) {
  return w[1].replace(/([аеёиоуэюя]́)/giu, '<b class="stress">$1</b>')
}
function audio(w) {
  return btn('audio ' + wordIds.get(w), icon('volume-2'), 'sound', 'Прослушать')
}
function mark(w) {
  let saved = state.saved.includes(w[0])
  return btn(
    'mark ' + wordIds.get(w),
    icon('bookmark'),
    'plain mark ' + (saved ? 'saved' : ''),
    saved ? 'Удалить из избранного' : 'В избранное',
  )
}
const player = new Audio()
let playRequest = 0
const packs = new Map()
function loadPack(level) {
  if (!packs.has(level))
    packs.set(
      level,
      fetch('audio/' + level + '.json')
        .then((r) => {
          if (!r.ok) throw Error('Missing audio')
          return r.json()
        })
        .catch((e) => {
          packs.delete(level)
          throw e
        }),
    )
  return packs.get(level)
}
function stopVoice() {
  playRequest++
  player.pause()
  $('.sound.playing')?.classList.remove('playing')
}
player.onended = stopVoice
async function speak(word, button) {
  stopVoice()
  const id = playRequest
  button.classList.add('playing')
  try {
    const pack = await loadPack(unitFor.get(word).level)
    if (id !== playRequest) return
    if (!pack[word[0]]) throw Error('Missing recording')
    player.src = 'data:audio/mpeg;base64,' + pack[word[0]]
    await player.play()
  } catch (err) {
    if (id !== playRequest) return
    stopVoice()
    notify('Не удалось воспроизвести запись. Попробуйте ещё раз.')
  }
}
modal.addEventListener('close', stopVoice)
function render() {
  $('header').innerHTML =
    `<div class="wrap bar">${btn('tab 0', '<img width="40" src="logo.svg">Ararat', 'brand')}<nav>${['Обучение', 'Словарь', 'Алфавит'].map((t, i) => btn('tab ' + i, icon(['graduation-cap', 'book-open', 'languages'][i]) + t, tab === i ? 'active' : '')).join('')}</nav><div class="tools">${btn('language', '<i class="flag"></i>' + icon('chevron-down'), 'lang', 'Язык курса')}${btn('settings', icon('settings'), 'plain', 'Настройки')}</div></div>`
  main.className = 'wrap'
  if (tab === 1) return dictionary()
  if (tab === 2) return alphabet()
  const course = familyOnly ? familyLessons : courseNow()
  const today = daily()
  const completed = course.filter((a) => state.done.includes(a.id)).length
  let l = course.find((a) => !state.done.includes(a.id)) || course[0],
    all = completed === course.length
  main.innerHTML = `<section>${levelBar()}<article class="hero"><b class="eyebrow">Урок ${unitNo(l)} &nbsp;•&nbsp; ${state.level} · ${levels[state.level]}</b><h1 class="${l.name.length > 13 ? 'long' : ''}">${l.name}</h1><p>${l.desc}</p>${btn('start ' + l.id, icon('play') + (all ? 'Повторить урок' : 'Начать урок'), 'primary start')}</article>
<div class="between heading"><h2>Программа курса</h2><span>Пройдено ${completed}/${course.length}</span></div>
<div class="filters topics">${state.level === 'A1' ? btn('topic 0', 'Все уроки', familyOnly ? '' : 'active') + btn('topic 1', 'Семья и дом', familyOnly ? 'active' : '') : '<span>' + vocabulary().length + ' карточек</span>'}${btn('exam', icon('graduation-cap') + 'Экзамен ' + state.level, 'examLink')}</div>
<div class="course">${course
    .map((a) => {
      const i = a.id
      let done = state.done.includes(i),
        active = !done && l === a
      return btn(
        'start ' + i,
        `<span class="tile">${a.emoji}</span><div><small>Урок ${unitNo(a)}</small><strong>${a.name}</strong><span class="meta">${icon('layers')}${a.words.length} карточек <em>·</em> ${icon('clock-3')}${Math.ceil(a.words.length * 0.8)} мин</span></div><i class="end">${icon(done ? 'check' : active ? 'play' : 'chevron-right')}</i>`,
        'lesson ' + (active ? 'next' : done ? 'done' : ''),
      )
    })
    .join(
      '',
    )}${btn('exam', icon('graduation-cap') + 'Итоговый экзамен ' + state.level, 'primary wide')}</div></section>
<aside>${progress()}<article class="panel daily"><div class="between"><b class="eyebrow">Слово дня</b>${mark(today)}</div><div class="sun">${['☀️', '🏔️', '🌸', '🌳', '🌊', '☁️'][wordIds.get(today) - 46] || ''}</div><div class="word">${today[0]} ${audio(today)}</div><span>[${transcription(today)}]</span><strong>${today[2]}</strong></article>
${btn('review', icon('repeat-2') + ' Повторить слова', 'outline wide')}</aside>`
}
function daily() {
  let d = new Date(),
    n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  if (!state.first) {
    state.first = n
    save()
  }
  const set = vocabulary().filter((w) => !w[0].includes(' '))
  return set[
    ((state.level === 'A1' ? set.indexOf(words[46]) : 0) + n - state.first + set.length * 10000) %
      set.length
  ]
}
function progress() {
  let streak = 0,
    offset = xp() ? 0 : -1
  while (state.days[day(offset - streak)]) streak++
  let total = Object.values(state.days).reduce((a, b) => a + b, 0),
    weekday = (new Date().getDay() + 6) % 7
  return `<article class="panel progress"><h2>Мой прогресс</h2><div class="stats"><div><i>🔥</i><div><strong>${streak}</strong>Дней подряд</div></div><div><i>⚡</i><div><strong>${total}</strong>Всего XP</div></div></div>
<div class="between goal">Дневная цель ${btn('settings', icon('pencil'), 'plain', 'Изменить цель')}<b>${xp()} / ${state.goal} XP</b></div><progress max="${state.goal}" value="${xp()}"></progress>
<div class="week">${'Пн Вт Ср Чт Пт Сб Вс'
    .split(' ')
    .map(
      (t, i) =>
        `<div class="${weekday === i ? 'today' : ''}">${t}<i class="${state.days[day(i - weekday)] ? 'hit' : ''}">${state.days[day(i - weekday)] ? icon('check') : ''}</i></div>`,
    )
    .join('')}</div></article>`
}
const learned = () =>
  courseNow()
    .filter((l) => state.done.includes(l.id))
    .flatMap((l) => l.words)
const pool = () =>
  filter === 0
    ? vocabulary()
    : filter === 1
      ? learned()
      : vocabulary().filter((w) => state.saved.includes(w[0]))
function dictionary() {
  main.innerHTML = `<section class="library"><div class="between"><h1>Словарь</h1>${btn('practice', 'Тренировка', 'primary')}</div><input type="search" placeholder="Поиск по слову или переводу" aria-label="Поиск"><div class="filters">${['Все', 'Изученные', 'Избранное'].map((v, i) => btn('filter ' + i, v, i === filter ? 'active' : '')).join('')}</div><div id="list"></div></section>`
  $('input').insertAdjacentHTML('beforebegin', levelBar())
  $('input').oninput = list
  list()
}
function list() {
  const normalize = (s) =>
    s
      .toLowerCase()
      .replace(/[՛՜՞։!?.,́]/g, '')
      .replaceAll('ё', 'е')
  let term = normalize($('input').value.trim()),
    results = pool().filter((w) => normalize(w.join(' ')).includes(term))
  $('#list').innerHTML =
    results
      .map(
        (w) =>
          `<div class="entry">${audio(w)}<div><strong>${w[0]}</strong> [${transcription(w)}]<p>${w[2]}</p></div>${mark(w)}</div>`,
      )
      .join('') || '<p>Слов пока нет. Измените поиск или выберите другой раздел.</p>'
  $('[data-action=practice]').disabled = !results.length
  practiceSet = results
}
function alphabet() {
  main.innerHTML = `<section class="library"><div class="between"><h1>Алфавит</h1>${btn('letters', 'Тренировка', 'primary')}</div><p>Нажмите на букву, чтобы изучить её. Звуки переданы приблизительно. Знак ʰ означает придыхание, ы̆ — короткий нейтральный звук, ғ — горловой звук.</p><div class="alphabet">${letters.map(([a, , b], i) => btn('letter ' + i, '<strong>' + a + '</strong>' + b)).join('')}</div></section>`
}
function letter(i) {
  show(
    closeBtn +
      `<h1 lang="hy">${letters[i][0]}</h1><p>Звук [${letters[i][2]}]</p>` +
      btn('letter ' + ((i + 1) % letters.length), 'Следующая буква ' + icon('arrow-right'), 'primary'),
  )
}
function settings() {
  show(
    closeBtn +
      `<h2>Настройки</h2>
<p>Озвучка — Гор</p>
${btn('audio 1', icon('volume-2') + 'Послушать пример', 'sound preview')}
<p>Дневная цель</p><div class="filters">${[10, 20, 30, 50].map((i) => btn('goal ' + i, i + ' XP', i === state.goal ? 'active' : '')).join('')}</div>
<p>${btn('hints', (state.hints ? '✓ ' : '') + 'Подсказки по чтению', 'outline ' + (state.hints ? 'active' : ''))}</p>
${btn('install', icon('download') + 'Установить приложение', 'primary')}
<p>Прогресс сохраняется в этом браузере.</p>`,
  )
}
window.onbeforeinstallprompt = (e) => {
  e.preventDefault()
  installPrompt = e
}
const shuffle = (a) => {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function examInfo() {
  const score = state.tests[state.level]
  show(
    closeBtn +
      `<h2>Экзамен ${state.level}</h2><p>${levels[state.level]} · ${courseNow().length} уроков</p>
<p>20 заданий по всему уровню. Переводите в обе стороны, слушайте Гора и заполняйте пропуски.</p>
<p>Для зачёта нужно 16 верных ответов. На каждый вопрос даётся одна попытка. Пересдавать можно без ограничений.</p>
${score ? `<p>Последний результат — ${score.last}/20<br>Лучший — ${score.best}/20 · ${score.best >= 16 ? 'Зачёт' : 'Пока без зачёта'}</p>` : ''}
${btn('test', score ? 'Пересдать' : 'Начать экзамен', 'primary wide')}<p>Это проверка материала курса, без выдачи сертификата.</p>`,
  )
}
const tokens = (w) => w[0].replace(/[՞՛՝՜։,]/g, '').split(' ')
function startExam() {
  const groups = shuffle(courseNow()).map((l) => shuffle(l.words))
  const queue = [],
    used = new Set()
  for (let i = 0; i < 20; i++) {
    const mode = i % 4,
      group = groups[i % groups.length]
    let w = group.find((a) => !used.has(a) && (mode !== 3 || tokens(a).length > 1))
    if (!w) w = shuffle(groups.flat()).find((a) => !used.has(a) && tokens(a).length > 1)
    used.add(w)
    queue.push([w, mode === 1 ? 2 : 0, ['read', 'reverse', 'listen', 'gap'][mode]])
  }
  q = {
    exam: true,
    queue: shuffle(queue),
    set: vocabulary(),
    card: vocabulary().length,
    solved: 0,
    errors: 0,
    misses: [],
  }
  exercise()
}
function finishExam() {
  const k = state.level,
    passed = q.solved >= 16
  state.tests[k] = { last: q.solved, best: Math.max(state.tests[k]?.best || 0, q.solved) }
  save()
  render()
  const review = q.misses
    .map(
      (w) =>
        `<div class="mistake">${audio(w)}<div><b>${w[0]}</b> [${transcription(w)}]<br>${w[2]} · Урок ${unitNo(unitFor.get(w))}</div></div>`,
    )
    .join('')
  show(
    closeBtn +
      `<h2>${k} · ${passed ? 'Экзамен сдан' : 'Нужно повторить'}</h2>
<p>Результат — ${q.solved}/20 · ${q.solved * 5}% · +${q.solved * 2} XP</p>
${q.misses.length ? btn('mistakes', 'Отработать ошибки', 'primary wide') : ''}
${passed && k !== 'C2' ? btn('level ' + (codes.indexOf(k) + 1), 'Перейти на ' + codes[codes.indexOf(k) + 1], 'skip') : ''}
${btn('test', 'Пройти ещё раз', 'skip')}${review ? '<p>Правильные ответы</p>' + review : ''}`,
  )
}
function alternatives(w, set, d) {
  const unique = new Map()
  for (const a of shuffle(set)) if (a[2 - d] !== w[2 - d]) unique.set(a[2 - d], a)
  return shuffle([w, ...[...unique.values()].slice(0, 3)])
}
function gap(w) {
  const parts = tokens(w),
    idx = shuffle(parts.map((_, i) => i))[0]
  const correct = parts[idx]
  parts[idx] = '____'
  const candidates = [...unitFor.get(w).words, ...vocabulary()].flatMap(tokens)
  const choices = [
    ...new Set(
      candidates.map((t) => t.toLowerCase()).filter((t) => t !== correct.toLowerCase() && t.length > 0),
    ),
  ].slice(0, 15)
  q.options = shuffle([
    w,
    ...shuffle(choices)
      .slice(0, 3)
      .map((t) => [t]),
  ])
  q.labels = q.options.map((a) => {
    const t = a === w ? correct : a[0]
    return idx === 0 ? t[0].toUpperCase() + t.slice(1) : t
  })
  return (
    '<h3>Вставьте слово</h3><div class="gapText" lang="hy">' +
    parts.join(' ') +
    '</div><p>' +
    w[2] +
    '</p>'
  )
}
function begin(set, lesson = null, abc = false) {
  const queue = shuffle(set)
    .map((w) => [w, 0])
    .concat(lesson ? shuffle(set).map((w) => [w, 2]) : [])
  if (lesson?.note)
    queue.push(
      ...shuffle(set.filter((w) => tokens(w).length > 1))
        .slice(0, 2)
        .map((w) => [w, 0, 'gap']),
    )
  if (lesson?.note?.startsWith('Диалог.'))
    queue.push(...set.filter((_, i) => i % 2).map((w) => [w, 2, 'reply']))
  q = {
    lesson,
    abc,
    set,
    card: lesson ? 0 : set.length,
    queue,
    total: queue.length + (lesson ? set.length : 0),
    solved: 0,
    errors: 0,
  }
  exercise()
}
function exercise() {
  let { lesson, set, card, queue, abc, solved } = q,
    preview = card < set.length
  if (!queue.length) {
    if (q.exam) return finishExam()
    if (lesson && !state.done.includes(lesson.id)) state.done.push(lesson.id)
    save()
    render()
    return show(
      closeBtn +
        '<div class="trophy">🏆</div><h2>' +
        (lesson ? 'Урок пройден!' : 'Тренировка завершена!') +
        '</h2><p>Верных ответов — ' +
        solved +
        ' · Ошибок — ' +
        q.errors +
        '</p><h2>+' +
        solved * 2 +
        ' XP</h2><br>' +
        btn('close', 'Готово', 'primary wide'),
    )
  }
  let [w, d, mode] = preview ? [set[card], 0] : queue[0]
  q.checked = false
  let top =
    closeBtn +
    '<small>' +
    (q.exam
      ? 'Экзамен ' + state.level + ' · ' + (21 - queue.length) + ' из 20'
      : (lesson ? lesson.name : 'Тренировка') +
        ' · ' +
        (preview ? 'Карточка ' + (card + 1) + ' из ' + set.length : 'Осталось ' + queue.length)) +
    '</small><progress max="' +
    (q.exam ? 20 : q.total) +
    '" value="' +
    (q.exam ? 20 - queue.length : (lesson ? card : 0) + solved) +
    '"></progress>'
  const front =
    '<div class="face"><strong>' + w[d] + '</strong>' + (!abc && !d ? audio(w) : '') + '</div>'
  const face =
    front + (!abc && !d && (preview || state.hints) ? '<span>[' + transcription(w) + ']</span>' : '')
  if (preview)
    return show(
      top +
        face +
        '<h2>' +
        w[2] +
        '</h2>' +
        (lesson.note
          ? '<details ' +
            (!card ? 'open' : '') +
            '><summary>Как это работает</summary>' +
            lesson.note +
            '</details>'
          : '<br>') +
        btn(
          'card',
          (card === set.length - 1 ? 'К заданиям' : 'Дальше') + icon('arrow-right'),
          'primary wide',
        ) +
        btn('skip', 'Сразу к заданиям', 'skip'),
    )
  let prompt
  if (mode === 'reply') {
    const question = set[set.indexOf(w) - 1]
    q.options = alternatives(
      w,
      set.filter((_, i) => i % 2),
      2,
    )
    q.labels = q.options.map((a) => a[0])
    prompt =
      '<h3>Как ответить собеседнику?</h3><div class="gapText">' +
      question[0] +
      '</div>' +
      audio(question)
  } else if (mode === 'gap') prompt = gap(w)
  else {
    let source = abc ? letters : q.exam || set.length < 4 ? unitFor.get(w).words : set
    q.options = alternatives(w, source, d)
    q.labels = q.options.map((a) => a[2 - d])
    prompt =
      mode === 'listen'
        ? '<h3>Прослушайте и выберите перевод</h3>' +
          btn('audio ' + wordIds.get(w), icon('volume-2') + 'Слушать', 'sound preview')
        : '<h3>' + (abc ? 'Как читается буква?' : 'Выберите перевод') + '</h3>' + (q.exam ? front : face)
  }
  show(
    top +
      prompt +
      '<div class="options">' +
      q.labels.map((label, i) => btn('answer ' + i, label)).join('') +
      '</div><div id="feedback" aria-live="polite"></div>',
  )
}
function answer(i) {
  if (q.checked) return
  q.checked = true
  let [w, d] = q.queue[0],
    ok = q.options[i] === w
  modal.querySelectorAll('.options button').forEach((b, j) => {
    b.disabled = true
    b.className = q.options[j] === w ? 'correct' : i === j ? 'wrong' : ''
  })
  q.retry = !ok && !q.exam
  if (ok) {
    q.solved++
    state.days[day()] = xp() + 2
    save()
  } else {
    q.errors++
    if (q.exam) q.misses.push(w)
  }
  const correction =
    q.exam || q.queue[0][2]
      ? '<div class="mistake">' +
        audio(w) +
        '<div>' +
        w[0] +
        ' [' +
        transcription(w) +
        ']<br>' +
        w[2] +
        '</div></div>'
      : ''
  $('#feedback').innerHTML =
    '<p>' +
    (ok
      ? 'Верно! +2 XP'
      : q.exam
        ? 'Ошибка'
        : 'Правильный ответ — ' + w[2 - d] + '. Повторим ещё раз.') +
    '</p>' +
    correction +
    btn('next', q.exam && q.queue.length === 1 ? 'Результат' : 'Дальше', 'primary wide')
  $('#feedback .primary').focus()
}
document.onclick = async (e) => {
  let b = e.target.closest('button')
  if (!b) return
  let [a, n] = b.dataset.action.split(' ')
  n = Number(n)
  if (a !== 'audio') stopVoice()
  switch (a) {
    case 'exam':
      examInfo()
      break
    case 'test':
      startExam()
      break
    case 'mistakes':
      begin(q.misses)
      break
    case 'tab':
      tab = n
      render()
      window.scrollTo(0, 0)
      break
    case 'language':
      show(
        closeBtn +
          '<h2>Армянский язык</h2><p>Восточноармянский для русскоговорящих</p>' +
          codes
            .map((k, i) =>
              btn(
                'level ' + i,
                k +
                  ' · ' +
                  levels[k] +
                  ' — ' +
                  courses[k].filter((l) => state.done.includes(l.id)).length +
                  '/' +
                  courses[k].length,
                'levelRow ' + (state.level === k ? 'active' : ''),
              ),
            )
            .join('') +
          '<p>Чтение русскими буквами приблизительное.</p>',
      )
      break
    case 'level':
      state.level = codes[n]
      familyOnly = false
      filter = 0
      save()
      modal.close()
      if (tab === 2) tab = 0
      render()
      window.scrollTo(0, 0)
      break
    case 'settings':
      settings()
      break
    case 'goal':
      state.goal = n
      save()
      render()
      settings()
      break
    case 'hints':
      state.hints = !state.hints
      save()
      settings()
      break
    case 'install':
      if (installPrompt) {
        await installPrompt.prompt()
        installPrompt = null
      } else
        show(
          closeBtn +
            '<h2>Установка</h2><p>В Chrome или Edge откройте меню браузера и выберите установку приложения. В Safari на iPhone выберите «Поделиться» → «На экран Домой».</p><p>Для установки нужен HTTPS или localhost.</p>',
        )
      break
    case 'close':
      modal.close()
      break
    case 'filter':
      filter = n
      dictionary()
      break
    case 'audio':
      speak(words[n], b)
      break
    case 'mark': {
      let t = words[n][0]
      state.saved = state.saved.includes(t) ? state.saved.filter((v) => v !== t) : [...state.saved, t]
      save()
      tab === 1 ? list() : render()
      break
    }
    case 'start':
      begin(lessons[n].words, lessons[n])
      break
    case 'card':
      q.card++
      exercise()
      break
    case 'skip':
      q.card = q.set.length
      exercise()
      break
    case 'answer':
      answer(n)
      break
    case 'next': {
      let item = q.queue.shift()
      if (q.retry) q.queue.push(item)
      exercise()
      break
    }
    case 'topic':
      familyOnly = Boolean(n)
      render()
      break
    case 'review': {
      let set = familyOnly ? familyLessons.flatMap((l) => l.words) : learned()
      begin(shuffle(set.length ? set : courseNow()[0].words).slice(0, 10))
      break
    }
    case 'practice':
      begin(shuffle(practiceSet).slice(0, 10))
      break
    case 'letters':
      begin(shuffle(letters).slice(0, 10), null, true)
      break
    case 'letter':
      letter(n)
  }
}
modal.onclose = () => {
  document.body.append($('#toast'))
  $('#toast').textContent = ''
  if (tab === 0) render()
}
render()
if ('serviceWorker' in navigator) {
  const updating = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating && !modal.open) location.reload()
    else if (updating) notify('Доступно обновление. Перезагрузите страницу после занятия.')
  })
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => notify('Не удалось подготовить офлайн-режим. Проверьте подключение.'))
}
