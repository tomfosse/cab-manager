import './style.css'
import { loadFonts } from './fonts'
import { BackOffice } from './back-office'
import { currentSandbox, DemoUnavailable, openSandbox, type Sandbox } from './demo'
import { type App, Frames } from './frames'

type View = 'both' | App

const PHONE = { width: 390, height: 844, bezel: 12 }
const PICKED_KEY = 'cab.showcase.picked'
const narrow = window.matchMedia('(max-width: 767px)')

const stage = document.querySelector<HTMLElement>('.stage')!
const picker = document.querySelector<HTMLElement>('.picker')!
const views = document.querySelector<HTMLElement>('.views')!
const expiry = document.querySelector<HTMLElement>('.expiry')!
const renew = document.querySelector<HTMLButtonElement>('.renew')!
const backOfficeLink = document.querySelector<HTMLButtonElement>('.console')!
const problem = document.querySelector<HTMLElement>('.problem')!
const frames = new Frames(stage)
const backOffice = new BackOffice()

let view: View = narrow.matches ? 'client' : 'both'

function readPicked(): App | null {
  try {
    const picked = window.sessionStorage.getItem(PICKED_KEY)
    return picked === 'client' || picked === 'cab' ? picked : null
  } catch {
    return null
  }
}

function writePicked(app: App) {
  try {
    window.sessionStorage.setItem(PICKED_KEY, app)
  } catch {
    return
  }
}

function show(next: View) {
  view = narrow.matches && next === 'both' ? (readPicked() ?? 'client') : next
  stage.dataset.view = view
  views.dataset.view = view
  for (const button of views.querySelectorAll<HTMLButtonElement>('button')) {
    const selected = button.dataset.view === view
    button.setAttribute('aria-checked', String(selected))
    button.tabIndex = selected ? 0 : -1
  }
  if (view !== 'both') writePicked(view)
  fit()
}

function fit() {
  if (narrow.matches) return
  const header = document.querySelector<HTMLElement>('.bar')!.offsetHeight
  const room = window.innerHeight - header - 176
  const scale = Math.min(1, Math.max(0.5, room / (PHONE.height + PHONE.bezel * 2)))
  document.documentElement.style.setProperty('--scale', scale.toFixed(3))
}

function layout() {
  const choosing = narrow.matches && !readPicked()
  picker.hidden = !choosing
  document.body.classList.toggle('choosing', choosing)
  show(narrow.matches ? (readPicked() ?? 'client') : view)
}

const clock = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

function describe(sandbox: Sandbox) {
  expiry.textContent = `Démo effacée à ${clock.format(new Date(sandbox.expiresAt))}`
}

function fail(error: unknown) {
  problem.hidden = false
  problem.textContent =
    error instanceof DemoUnavailable ? error.message : 'La démo n’a pas pu démarrer'
}

async function start(fresh: boolean) {
  renew.disabled = true
  problem.hidden = true
  try {
    const sandbox = fresh ? await openSandbox() : await currentSandbox()
    describe(sandbox)
    frames.share(sandbox)
    backOffice.share(sandbox)
  } catch (error) {
    fail(error)
  } finally {
    renew.disabled = false
  }
}

views.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-view]')
  if (button) show(button.dataset.view as View)
})

views.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const buttons = [...views.querySelectorAll<HTMLButtonElement>('button')].filter(
    (button) => button.offsetParent !== null,
  )
  const index = buttons.findIndex((button) => button.dataset.view === view)
  const next =
    buttons[(index + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length]
  if (!next) return
  show(next.dataset.view as View)
  next.focus()
})

picker.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-pick]')
  if (!button) return
  writePicked(button.dataset.pick as App)
  layout()
})

renew.addEventListener('click', () => void start(true))
backOfficeLink.addEventListener('click', () => backOffice.open())
narrow.addEventListener('change', layout)
window.addEventListener('resize', fit)

loadFonts()
layout()
void start(false)
