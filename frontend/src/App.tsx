import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { createBrowserRouter, Link, NavLink, Outlet, RouterProvider, useLocation } from 'react-router'
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, Bookmark, CalendarDays, Check, ChevronDown,
  ChevronRight, CircleCheck, Clock3, Ellipsis, History, LayoutGrid, Leaf, LoaderCircle, LogOut,
  Mic, Plus, Repeat2, Search, Settings as SettingsIcon, Sparkles, X,
} from 'lucide-react'
import {
  getPromises,
  getActivities,
  createPromise,
  updatePromise,
  deletePromise,
  createActivity,
  updateActivity,
  deleteActivity,
  interpretCapture,
} from './services/api'

import type {
  PromiseRecord,
  ActivityRecord,
  CaptureInterpretation,
} from './services/api'

type Kind = 'promise' | 'activity'
type Memory = { id: string; kind: Kind; title: string; person: string; date: string; notes: string; frequency: string; custom: string; done: boolean; icon?: 'plant' | 'home' | 'car' | 'clean' }
type Profile = { name: string; email: string; timezone: string; format: string; notifications: boolean }
type Panel = {
  mode: 'review' | 'add' | 'edit' | 'detail' | 'delete';
  item: Memory;
  source?: string;
  clarification?: string;
  onSaved?: () => void;
}
type Store = { memories: Memory[]; today: string; profile: Profile; setProfile: (p: Profile) => void; open: (p: Panel) => void; add: (kind: Kind) => void; complete: (item: Memory) => void; notify: (text: string) => void; signOut: () => void }
const Context = createContext<Store | null>(null)
function useMemory() { const value = useContext(Context); if (!value) throw new Error('Missing memory space'); return value }
function promiseToMemory(record: PromiseRecord): Memory {
  return {
    id: record.id,
    kind: 'promise',
    title: record.title,
    person: record.person ?? '',
    date: record.due_date ?? '',
    notes: record.notes ?? '',
    frequency: '',
    custom: '',
    done: record.status === 'completed',
  }
}

function activityToMemory(record: ActivityRecord): Memory {
  const unitNames: Record<string, string> = {
    day: 'Daily',
    week: 'Weekly',
    month: 'Monthly',
    year: 'Yearly',
  }

  const frequency =
    record.recurrence_interval === 1 && record.recurrence_unit
      ? unitNames[record.recurrence_unit] ?? 'Custom'
      : record.recurrence_interval || record.recurrence_label
        ? 'Custom'
        : ''

  const custom =
    record.recurrence_label ??
    (record.recurrence_interval && record.recurrence_unit
      ? `Every ${record.recurrence_interval} ${record.recurrence_unit}${record.recurrence_interval > 1 ? 's' : ''}`
      : '')

  return {
    id: record.id,
    kind: 'activity',
    title: record.title,
    person: '',
    date: record.occurred_on,
    notes: record.notes ?? '',
    frequency,
    custom: frequency === 'Custom' ? custom : '',
    done: true,
  }
}
function getRecurrenceFields(item: Memory) {
  const standard: Record<string, string> = {
    Daily: 'day',
    Weekly: 'week',
    Monthly: 'month',
    Yearly: 'year',
  }

  if (standard[item.frequency]) {
    return {
      recurrence_interval: 1,
      recurrence_unit: standard[item.frequency],
      recurrence_label: null,
    }
  }

  if (item.frequency === 'Custom') {
    const match = item.custom.trim().match(
      /^every\s+(\d+)\s+(day|week|month|year)s?$/i
    )

    return {
      recurrence_interval: match ? Number(match[1]) : null,
      recurrence_unit: match ? match[2].toLowerCase() : null,
      recurrence_label: item.custom.trim() || null,
    }
  }

  return {
    recurrence_interval: null,
    recurrence_unit: null,
    recurrence_label: null,
  }
}

const navigation = [
  { to: '/', name: 'Overview', icon: LayoutGrid },
  { to: '/promises', name: 'Promises', icon: Bookmark },
  { to: '/last-done', name: 'Last Done', icon: History },
  { to: '/settings', name: 'Settings', icon: SettingsIcon },
]
const examples = [
  "I promised Sarah I'd send her the gardening website tomorrow.",
  'Changed my bedsheets today.',
  'I usually clean my coffee machine every month.',
]
const surface = 'rounded-2xl border border-line bg-white'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-action px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#415e77] active:bg-[#364e63] disabled:cursor-not-allowed disabled:bg-[#687f94]'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-line bg-white px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-soft'
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink'
const field = 'min-h-11 w-full rounded-[10px] border border-[#dbe3eb] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-muted'
const linkStyle = 'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg text-sm font-bold text-action hover:underline'

function dateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
function fromKey(date: string) { return new Date(`${date}T12:00:00`) }
function shift(date: string, days: number) { const d = fromKey(date); d.setDate(d.getDate() + days); return dateKey(d) }
function dayDelta(date: string, today: string) { return Math.round((fromKey(date).getTime() - fromKey(today).getTime()) / 86400000) }
function todayIn(timezone: string) { return new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) }
function displayDate(date: string, format = 'Friendly') {
  if (!date) return 'No date set'
  if (format === 'ISO') return date
  if (format === 'Day first') return fromKey(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return fromKey(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function relative(date: string, today: string, format?: string) {
  if (!date) return 'No date set'
  const delta = dayDelta(date, today)
  if (delta === 0) return 'Today'
  if (delta === 1) return 'Tomorrow'
  if (delta === -1) return 'Yesterday'
  return displayDate(date, format)
}
function blank(kind: Kind, date = ''): Memory { return { id: '', kind, title: '', person: '', date, notes: '', frequency: '', custom: '', done: false } }
function seed(today: string): Memory[] {
  const friday = (5 - fromKey(today).getDay() + 7) % 7 || 7
  return [
    { ...blank('promise', shift(today, 1)), id: 'p1', title: 'Send the gardening website', person: 'Sarah' },
    { ...blank('promise', shift(today, friday === 1 ? 2 : friday)), id: 'p2', title: 'Share the project document', person: 'John' },
    { ...blank('promise', shift(today, -2)), id: 'p3', title: 'Return the book', person: 'Emily' },
    { ...blank('promise', shift(today, -3)), id: 'p4', title: 'Call Mom', done: true },
    { ...blank('activity', today), id: 'a1', title: 'Changed bedsheets', icon: 'home' },
    { ...blank('activity', shift(today, -1)), id: 'a2', title: 'Watered indoor plants', icon: 'plant', frequency: 'Weekly' },
    { ...blank('activity', shift(today, -14)), id: 'a3', title: 'Cleaned refrigerator', icon: 'clean', frequency: 'Monthly' },
    { ...blank('activity', shift(today, -22)), id: 'a4', title: 'Serviced car', icon: 'car' },
  ]
}
const numberWords: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const months = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const datePattern = new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|(?:${months})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|(?:in\\s+)?(?:\\d+|${Object.keys(numberWords).join('|')})\\s+(?:days?|weeks?|months?|years?)(?:\\s+ago)?|(?:last|next)\\s+(?:week|month|year)|(?:this\\s+)?weekend|(?:next\\s+|this\\s+|last\\s+)?(?:${weekdays.join('|')})|today|tomorrow|yesterday)\\b`, 'i')
function interpretDate(text: string, today: string, kind: Kind) {
  const word = text.toLowerCase()
  if (word === 'today') return today
  if (word === 'tomorrow') return shift(today, 1)
  if (word === 'yesterday') return shift(today, -1)
  const d = fromKey(today)
  if (word.includes('weekend')) return shift(today, (6 - d.getDay() + 7) % 7)
  const weekday = weekdays.findIndex(w => word.endsWith(w))
  if (weekday >= 0) {
    const past = word.startsWith('last') || (kind === 'activity' && !word.startsWith('next'))
    const delta = past ? -((d.getDay() - weekday + 7) % 7 || (word.startsWith('last') ? 7 : 0)) : (weekday - d.getDay() + 7) % 7 || (word.startsWith('next') ? 7 : 0)
    return shift(today, delta)
  }
  const relativeMatch = word.match(/^(?:(last|next|in)\s+)?(?:(\w+)\s+)?(day|week|month|year)s?(?:\s+(ago))?$/)
  if (relativeMatch) {
    const [, direction, count, unit, ago] = relativeMatch
    const amount = (count ? numberWords[count] ?? Number(count) : 1) * (direction === 'last' || ago ? -1 : 1)
    if (!Number.isFinite(amount)) return ''
    if (unit === 'day' || unit === 'week') return shift(today, amount * (unit === 'week' ? 7 : 1))
    const originalDay = d.getDate()
    d.setDate(1)
    d.setMonth(d.getMonth() + amount * (unit === 'year' ? 12 : 1))
    d.setDate(Math.min(originalDay, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
    return dateKey(d)
  }
  const clean = text.replace(/(\d)(st|nd|rd|th)\b/i, '$1')
  const parsed = /^\d{4}-/.test(clean) ? fromKey(clean) : new Date(/\d{4}/.test(clean) ? clean : `${clean} ${d.getFullYear()}`)
  if (!Number.isFinite(parsed.getTime())) return ''
  if (!/\d{4}/.test(clean)) {
    if (kind === 'promise' && dateKey(parsed) < today) parsed.setFullYear(parsed.getFullYear() + 1)
    if (kind === 'activity' && dateKey(parsed) > today) parsed.setFullYear(parsed.getFullYear() - 1)
  }
  return dateKey(parsed)
}
function extract(input: string, today: string): Memory | null {
  const normalized = input.trim().replace(/[’]/g, "'").replace(/[.!?]+$/, '')
  if (!/^[^\n]*\p{L}+[^\n]*\s+[^\n]*\p{L}/u.test(normalized) || /^(hi there|hello there|good morning|thank you)$/i.test(normalized)) return null
  const recurrence = normalized.match(/\b(?:every\s+(?:(?:\d+|\w+)\s+)?(?:day|week|month|year)s?|daily|weekly|monthly|yearly|annually)\b/i)
  const withoutRecurrence = recurrence ? normalized.replace(recurrence[0], '') : normalized
  const dateMatch = withoutRecurrence.match(datePattern)
  const isPromise = /\b(?:promised|told|need to|have to|said i'd|i'll|i will|i should|i plan to|remind me to|must)\b/i.test(normalized) || (!recurrence && /\b(?:tomorrow|next)\b/i.test(dateMatch?.[0] ?? ''))
  const kind = isPromise ? 'promise' : 'activity'
  let text = withoutRecurrence
  if (dateMatch) {
    const index = text.indexOf(dateMatch[0])
    if (index >= 0) text = text.slice(0, index).replace(/\s+(?:by|on|as of|before|at|due)\s*$/i, '') + text.slice(index + dateMatch[0].length)
  }
  const named = text.match(/^i\s+(?:promised|told)\s+(.+?)\s+(?:that\s+)?(?:i'd|i would|i'll|i will|to)\s+(.+)$/i)
  let person = named?.[1] ?? ''
  if (kind === 'promise' && !person) person = text.match(/\b(?:call|text|email|visit)\s+([A-Z][\p{L}'’-]+(?:\s+[A-Z][\p{L}'’-]+)*)\s*$/u)?.[1] ?? ''
  text = (named?.[2] ?? text).trim().replace(/^(?:i\s+(?:said\s+i'd|promised\s+to|need\s+to|have\s+to|will|should|plan\s+to|must)|i'll|remind\s+me\s+to)\s+/i, '').replace(/^i\s+/i, '').replace(/^(?:last|usually|just|already|recently)\s+/i, '').replace(/\bmy\s+/gi, '').replace(/\s+/g, ' ').trim().replace(/[,;:-]+$/, '').trim()
  if (!text) return null
  const freq = recurrence?.[0].toLowerCase() ?? ''
  const frequency = /^(every day|daily)$/.test(freq) ? 'Daily' : /^(every week|weekly)$/.test(freq) ? 'Weekly' : /^(every month|monthly)$/.test(freq) ? 'Monthly' : /^(every year|yearly|annually)$/.test(freq) ? 'Yearly' : freq ? 'Custom' : ''
  const date = dateMatch ? interpretDate(dateMatch[0], today, kind) : kind === 'activity' && !frequency ? today : ''
  return { ...blank(kind, date), title: text[0].toUpperCase() + text.slice(1), person, frequency: kind === 'activity' ? frequency : '', custom: frequency === 'Custom' ? freq : '' }
}
function status(item: Memory, today: string) { return item.done ? 'Completed' : item.date && item.date < today ? 'Overdue' : 'Upcoming' }
function dueText(item: Memory, today: string, format: string) {
  if (!item.date) return 'No due date'
  const days = dayDelta(item.date, today)
  if (item.done) return displayDate(item.date, format)
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} overdue`
  if (days < 2) return `Due ${relative(item.date, today).toLowerCase()}`
  if (days <= 7 && format === 'Friendly') return `Due ${fromKey(item.date).toLocaleDateString('en-US', { weekday: 'long' })}`
  return `Due ${displayDate(item.date, format)}`
}
function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(n => n[0]?.toUpperCase()).join('') || 'R' }

function Brand() {
  return <Link to="/" aria-label="remember. Overview" className="inline-flex min-h-11 w-fit items-center gap-2.5 rounded-lg">
    <span className="grid size-8 place-items-center rounded-[10px] bg-[#dce7f0] text-[#4b657e]">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>
    </span><span className="text-[24px] font-extrabold tracking-[-1.5px] text-ink">remember<span className="text-[#718ba3]">.</span></span>
  </Link>
}
function Navigation({ mobile = false }: { mobile?: boolean }) {
  return <nav aria-label={mobile ? 'Mobile navigation' : 'Main navigation'} className={mobile ? 'fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden' : 'flex flex-col gap-1.5'}>
    {navigation.map(({ to, name, icon: Icon }) => <NavLink key={to} end to={to} className={({ isActive }) => `${mobile ? 'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg text-[14px]' : 'flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm md:max-lg:justify-center md:max-lg:px-0'} font-bold transition-colors ${isActive ? 'bg-[#e8eff5] text-[#39556f]' : 'text-muted hover:bg-canvas hover:text-ink'}`} title={name}>
      <Icon size={19} strokeWidth={1.7}/><span className={mobile ? '' : 'md:max-lg:sr-only'}>{name}</span>
    </NavLink>)}
  </nav>
}
function Avatar({ name }: { name: string }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#d6e3ec] bg-[#e5edf4] text-sm font-extrabold text-[#48637c]" aria-hidden="true">{initials(name)}</span>
}
function Layout() {
  const [profile, setProfile] = useState<Profile>({ name: 'Alex Morgan', email: 'alex@example.com', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, format: 'Friendly', notifications: true })
  const today = todayIn(profile.timezone)
  const [memories, setMemories] = useState<Memory[]>([])
  const [panel, setPanel] = useState<Panel | null>(null)
  const [toast, setToast] = useState('')
  const [signedOut, setSignedOut] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const location = useLocation()
  const main = useRef<HTMLElement>(null)
  const page = navigation.find(n => n.to === location.pathname)?.name ?? 'Overview'
  useEffect(() => {
  async function loadMemories() {
    try {
      const [promises, activities] = await Promise.all([
        getPromises(),
        getActivities(),
      ])

      setMemories([
        ...promises
          .filter((item) => item.status !== 'cancelled')
          .map(promiseToMemory),

        ...activities.map(activityToMemory),
      ])
    } catch (error) {
      console.error('Failed to load memories:', error)
      notify('Could not load memories. Please check your connection.')
    }
  }

  loadMemories()
  }, [])
  useEffect(() => { window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }) }, [location.pathname])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  function notify(text: string) { window.clearTimeout(timer.current); setToast(text); timer.current = window.setTimeout(() => setToast(''), 4400) }
    async function complete(item: Memory) {
    if (item.kind !== 'promise') return

    const newStatus = item.done ? 'open' : 'completed'

    try {
      const updatedRecord = await updatePromise(item.id, {
        status: newStatus,
      })

      const updatedMemory = promiseToMemory(updatedRecord)

      setMemories(prev =>
        prev.map(memory =>
          memory.id === item.id ? updatedMemory : memory
        )
      )

      notify(
        newStatus === 'completed'
          ? 'Promise marked complete.'
          : 'Promise reopened.'
      )
    } catch (error) {
      console.error('Failed to update promise status:', error)
      notify('Could not update this promise. Please try again.')
    }
  }
  async function save(item: Memory): Promise<boolean> {
    try {
      let savedMemory: Memory

      if (item.kind === 'promise') {
        const payload = {
          title: item.title.trim(),
          person: item.person.trim() || null,
          notes: item.notes.trim() || null,
          due_date: item.date || null,
          ...(item.id ? { status: item.done ? 'completed' as const : 'open' as const } : {}),
        }

        const record = item.id
          ? await updatePromise(item.id, payload)
          : await createPromise(payload)

        savedMemory = promiseToMemory(record)
      } else {
        const payload = {
          title: item.title.trim(),
          notes: item.notes.trim() || null,
          occurred_on: item.date,
          ...getRecurrenceFields(item),
        }

        const record = item.id
          ? await updateActivity(item.id, payload)
          : await createActivity(payload)

        savedMemory = activityToMemory(record)
      }

      setMemories(prev =>
        item.id
          ? prev.map(memory =>
              memory.id === savedMemory.id ? savedMemory : memory
            )
          : [savedMemory, ...prev]
      )

      panel?.onSaved?.()
      setPanel(null)
      notify(item.id ? 'Memory updated.' : 'Memory saved successfully!')

      return true
    } catch (error) {
      console.error('Failed to save memory:', error)
      notify('Could not save memory. Please try again.')
      return false
    }
  }
  async function remove(item: Memory) {
    try {
      if (item.kind === 'promise') {
        await deletePromise(item.id)
      } else {
        await deleteActivity(item.id)
      }

      setMemories(prev =>
        prev.filter(memory => memory.id !== item.id)
      )

      setPanel(null)
      notify('Memory deleted successfully.')
    } catch (error) {
      console.error('Failed to delete memory:', error)
      notify('Could not delete this memory. Please try again.')
    }
  }

  const add = (kind: Kind) => setPanel({ mode: 'add', item: blank(kind, kind === 'activity' ? today : '') })

  if (signedOut) return <div className="grid min-h-dvh place-items-center bg-canvas p-5"><div className={`${surface} w-full max-w-md p-8`}><Brand/><h1 className="mt-6 text-2xl font-extrabold">You’re signed out of the demo.</h1><p className="my-4 text-muted">Your memories are available until this preview is reloaded.</p><button className={primary} onClick={() => setSignedOut(false)}>Return to the demo <ArrowRight size={17}/></button></div></div>
  return <Context.Provider value={{ memories, today, profile, setProfile, open: setPanel, add, complete, notify, signOut: () => { setToast(''); setSignedOut(true) } }}>
    <a href="#main" className="sr-only z-50 rounded-lg bg-white p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[76px] flex-col border-r border-line bg-white px-4 pt-[22px] pb-6 md:flex lg:w-[242px] lg:px-5">
      <div className="mb-[37px] lg:pl-2 md:max-lg:[&_a>span:last-child]:sr-only"><Brand/></div>
      <p className="mb-2.5 px-3 text-xs font-extrabold tracking-[.14em] text-muted md:max-lg:sr-only">WORKSPACE</p>
      <Navigation/>
      <div className="mt-auto hidden rounded-xl border border-[#e4ebf2] bg-[#f5f8fb] px-3.5 py-3.5 lg:block">
        <Sparkles size={17} strokeWidth={1.6} className="mb-2 text-action"/>
        <p className="text-sm font-bold leading-snug text-[#465b70]">Your memory,<br/>a little lighter.</p>
      </div>
    </aside>
    <div className="min-h-dvh pb-20 md:ml-[76px] md:pb-0 lg:ml-[242px]">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-[72px] max-w-[1330px] items-center justify-between gap-3 px-4 sm:px-7 xl:px-10">
          <div className="md:hidden"><Brand/></div>
          <p className="hidden text-[15px] font-extrabold md:block">{page}</p>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-2 text-sm font-semibold text-muted sm:inline-flex"><CalendarDays size={16} strokeWidth={1.7}/>{fromKey(today).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <span className="hidden h-7 w-px bg-line sm:block"/>
            <ProfileMenu key={location.pathname} profile={profile} signOut={() => { setToast(''); setSignedOut(true) }}/>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} ref={main} className="mx-auto max-w-[1330px] px-4 pt-7 pb-9 outline-none sm:px-7 sm:pt-9 xl:px-10"><Outlet/></main>
    </div>
    <Navigation mobile/>
    {panel && <MemoryDialog key={`${panel.mode}-${panel.item.id}-${panel.item.title}`} panel={panel} close={() => setPanel(null)} save={save} remove={remove}/>}
    <div role="status" aria-live="polite" className="fixed right-4 bottom-21 z-40 max-w-[calc(100%-2rem)] md:right-7 md:bottom-7">
      {toast && <div className="flex items-center gap-3 rounded-xl border border-[#d8e3ed] bg-white py-1 pl-3.5 pr-1 shadow-lg shadow-[#273c5014]"><CircleCheck size={19} className="shrink-0 text-action"/><span className="text-sm font-bold">{toast}</span><button type="button" aria-label="Dismiss notification" onClick={() => setToast('')} className={iconButton}><X size={17}/></button></div>}
    </div>
  </Context.Provider>
}
function ProfileMenu({ profile, signOut }: { profile: Profile; signOut: () => void }) {
  return <details className="group relative">
    <summary aria-label="Profile menu" className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-1.5 text-sm font-bold hover:bg-canvas [&::-webkit-details-marker]:hidden"><Avatar name={profile.name}/><span className="hidden lg:inline">{profile.name}</span><ChevronDown size={15} className="text-muted group-open:rotate-180"/></summary>
    <div className="absolute top-full right-0 z-30 mt-2 w-48 rounded-xl border border-line bg-white p-1.5 shadow-lg shadow-slate-900/8">
      <Link to="/settings" onClick={e => e.currentTarget.closest('details')?.removeAttribute('open')} className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-sm font-bold hover:bg-canvas"><SettingsIcon size={16}/> Settings</Link>
      <button onClick={signOut} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-bold hover:bg-canvas"><LogOut size={16}/> Sign out of demo</button>
    </div>
  </details>
}
function CaptureArt() {
  return <svg aria-hidden="true" viewBox="0 0 440 245" fill="none" className="pointer-events-none absolute top-0 right-0 hidden h-[230px] w-[415px] max-w-[48%] sm:block">
    <defs><pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#9fb5c8" opacity=".36"/></pattern></defs>
    <path d="M132 0h308v245H132z" fill="url(#dots)"/>
    <g stroke="#a9bfd1" strokeWidth="1"><ellipse cx="290" cy="112" rx="136" ry="50" transform="rotate(-23 290 112)"/><ellipse cx="290" cy="112" rx="115" ry="73" transform="rotate(28 290 112)" strokeDasharray="3 6"/></g>
    <g transform="translate(232 33) rotate(12 49 62)">
      <rect x="9" y="9" width="104" height="132" rx="15" fill="#cadbe8" stroke="#a2b8cc"/>
      <rect x="0" y="0" width="104" height="132" rx="15" fill="#edf4f9" stroke="#a2b8cc"/>
      <path d="M18 0v132" stroke="#b5cadd"/><path d="M31 60h54M31 76h54M31 92h39M31 108h29" stroke="#b1c5d6" strokeWidth="2" strokeLinecap="round"/>
      <path d="M67 0v32l10-6 10 6V0" fill="#c9d8e6" stroke="#a2b8cc" strokeLinejoin="round"/>
      <path d="M-5 25H6M-5 44H6M-5 63H6M-5 82H6M-5 101H6" stroke="#829fb8" strokeWidth="2" strokeLinecap="round"/>
    </g>
    <path d="M374 34c0 10-5 15-15 15 10 0 15 5 15 15 0-10 5-15 15-15-10 0-15-5-15-15Z" fill="#b3c7d8" stroke="#87a3ba"/>
    <path d="M181 127c0 7-3 10-10 10 7 0 10 3 10 10 0-7 3-10 10-10-7 0-10-3-10-10Z" fill="#c1d3e1" stroke="#90acc2"/>
    <circle cx="397" cy="123" r="4" fill="#dbe7ef" stroke="#96b1c7"/><circle cx="205" cy="47" r="3" fill="#9ab5c9"/>
  </svg>
}

function Capture() {
  const { today, profile, open, add, notify } = useMemory()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showExamples, setShowExamples] = useState(false)
  const textbox = useRef<HTMLTextAreaElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()

    if (busy || !input.trim()) return

    setBusy(true)
    setError('')

    const source = input.trim()

    try {
      const result = await interpretCapture(
        source,
        today,
        profile.timezone,
      )

      const unitNames: Record<string, string> = {
        day: 'Daily',
        week: 'Weekly',
        month: 'Monthly',
        year: 'Yearly',
      }

      const frequency =
        result.kind === 'activity'
          ? result.recurrence_interval === 1 && result.recurrence_unit
            ? unitNames[result.recurrence_unit] ?? 'Custom'
            : result.recurrence_interval || result.recurrence_label
              ? 'Custom'
              : ''
          : ''

      const custom =
        result.recurrence_label ??
        (result.recurrence_interval && result.recurrence_unit
          ? `Every ${result.recurrence_interval} ${result.recurrence_unit}${result.recurrence_interval > 1 ? 's' : ''}`
          : '')

      const item: Memory = {
        id: '',
        kind: result.kind,
        title: result.title,
        person: result.person ?? '',
        date: result.date ?? '',
        notes: result.notes ?? '',
        frequency,
        custom: frequency === 'Custom' ? custom : '',
        done: result.kind === 'activity',
      }

      open({
        mode: 'review',
        item,
        source,
        clarification: result.needs_clarification
          ? result.clarification_question ?? undefined
          : undefined,
        onSaved: () => setInput(''),
      })
    } catch (error) {
      console.error('AI capture failed:', error)
      setError(
        'Could not organize your memory. Please check your connection and try again.',
      )
      notify('AI capture is temporarily unavailable.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="capture-title" className="relative isolate overflow-hidden rounded-2xl border border-[#d5e1eb] bg-[#e8eff6] px-4 pt-5 pb-2 sm:px-6 sm:pt-6 lg:px-7">
      <CaptureArt/>
      <div className="relative">
        <div className="mb-4 flex items-center gap-2 text-xs font-extrabold tracking-[.14em] text-[#4d657c]">
          <Sparkles size={17} strokeWidth={1.7}/> QUICK CAPTURE
        </div>

        <h2 id="capture-title" className="text-[25px] leading-tight font-extrabold tracking-[-.035em] sm:text-[29px]">
          Capture a memory
        </h2>

        <p className="mt-1.5 mb-[18px] max-w-md text-sm leading-relaxed text-[#4d6276]">
          A promise you made, something you did, or a routine to keep.
        </p>

        <form onSubmit={submit} className="relative rounded-xl border border-[#d5e0ea] bg-white shadow-[0_3px_9px_#42658109] focus-within:border-accent">
          <textarea
            ref={textbox}
            rows={2}
            value={input}
            readOnly={busy}
            onChange={e => {
              setInput(e.target.value)
              setError('')
            }}
            aria-label="Memory to capture"
            aria-describedby={error ? 'capture-error' : 'capture-helper'}
            placeholder="Tell me something you want to remember..."
            className="block min-h-[67px] w-full resize-y rounded-t-xl px-4 pt-3.5 pb-1 text-[15px] leading-relaxed placeholder:text-muted focus-visible:outline-none"
          />

          <div className="flex items-center justify-end gap-1.5 px-2 pb-2 sm:gap-2">
            <button
              type="button"
              aria-label="Voice capture preview"
              title="Voice capture is not available yet"
              onClick={() => notify('Voice capture isn’t available in this demo.')}
              className={iconButton}
            >
              <Mic size={19} strokeWidth={1.7}/>
            </button>

            <button
              type="submit"
              disabled={busy || !input.trim()}
              className={primary}
            >
              {busy
                ? <LoaderCircle size={17} className="animate-spin"/>
                : <Sparkles size={17}/>}
              {busy ? 'Making sense of it…' : 'Remember this'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p id="capture-helper" role="status" className="py-1 text-sm text-[#4d6276]">
            {busy
              ? 'Organizing your memory.'
              : "Just type naturally. I'll organize it for you."}
          </p>

          <button
            type="button"
            aria-expanded={showExamples}
            className={linkStyle}
            onClick={() => setShowExamples(v => !v)}
          >
            Try an example <ArrowDownLeft size={15}/>
          </button>
        </div>

        {showExamples && (
          <div className="mb-3 grid gap-2 sm:grid-cols-3">
            {examples.map(example => (
              <button
                key={example}
                type="button"
                disabled={busy}
                className={`${secondary} justify-start text-left font-semibold`}
                onClick={() => {
                  setInput(example)
                  setError('')
                  setShowExamples(false)
                  textbox.current?.focus()
                }}
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div id="capture-error" role="alert" className="mb-3 rounded-lg bg-[#f9eeec] px-3 pt-2 text-sm text-[#804f4c]">
            {error}
            <div className="flex flex-wrap gap-x-4">
              <button className={linkStyle} onClick={() => add('promise')}>
                Add promise
              </button>
              <button className={linkStyle} onClick={() => add('activity')}>
                Add activity
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function IconTile({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'lavender' | 'amber' | 'rose' }) {
  const colors = { blue: 'bg-[#e9f0f6] text-[#526e88]', lavender: 'bg-[#efedf6] text-[#6e618b]', amber: 'bg-[#f8f0e2] text-[#826234]', rose: 'bg-[#f8eeed] text-[#985e5e]' }
  return <span className={`grid size-10 shrink-0 place-items-center rounded-[11px] ${colors[tone]}`}>{children}</span>
}
function ActivityIcon({ item }: { item: Memory }) {
  const Icon = item.icon === 'plant' || /plant/i.test(item.title) ? Leaf : item.icon === 'clean' || /clean/i.test(item.title) ? Sparkles : item.icon === 'car' ? Clock3 : item.icon === 'home' || /bedsheet/i.test(item.title) ? CircleCheck : History
  return <IconTile><Icon size={18} strokeWidth={1.7}/></IconTile>
}
function SummaryCard({ to, icon, tone, label, value, caption }: { to: string; icon: ReactNode; tone: 'blue' | 'lavender' | 'amber'; label: string; value: string; caption: string }) {
  return <Link to={to} className={`${surface} group flex min-w-0 flex-col gap-3 p-4 transition-colors hover:border-[#a9bed0] sm:p-[17px]`}>
    <div className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2.5"><IconTile tone={tone}>{icon}</IconTile><span className="text-sm leading-snug font-bold text-muted">{label}</span></div><ArrowUpRight size={17} className="shrink-0 text-muted transition-colors group-hover:text-ink"/></div>
    <div><p className={`wrap-break-word font-extrabold tracking-[-.035em] ${tone === 'blue' ? 'text-[20px] leading-[30px]' : 'text-[27px] leading-[30px]'}`}>{value}</p><p className="mt-0.5 text-sm text-muted">{caption}</p></div>
  </Link>
}
function PageIntro({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-[32px] leading-tight font-extrabold tracking-[-.045em] sm:text-[37px]">{title}</h1><p className="mt-1.5 text-[15px] leading-relaxed text-muted">{description}</p></div>{action}
  </div>
}
function Overview() {
  const { memories, today, profile, open } = useMemory()
  const promises = memories.filter(m => m.kind === 'promise' && !m.done)
  const upcoming = promises.filter(m => m.date && dayDelta(m.date, today) >= 0 && dayDelta(m.date, today) <= 7)
  const attention = [...upcoming, ...promises.filter(m => m.date && m.date < today)]
  const recent = memories.filter(m => m.kind === 'activity' && m.date).sort((a, b) => b.date.localeCompare(a.date))
  return <>
    <PageIntro title="Good morning!" description="Let's make remembering a little easier."/>
    <Capture/>
    <section aria-label="Memory summary" className="mt-5 grid gap-3.5 sm:grid-cols-3">
      <SummaryCard to="/promises?status=open" label="Open Promises" value={String(promises.length)} caption="Commitments to keep" tone="lavender" icon={<Bookmark size={19} strokeWidth={1.7}/>}/>
      <SummaryCard to="/promises?status=soon" label="Upcoming" value={String(upcoming.length)} caption="Due in the next 7 days" tone="amber" icon={<Clock3 size={19} strokeWidth={1.7}/>}/>
      <SummaryCard to="/last-done" label="Last Done" value={recent[0]?.title ?? 'No activity yet'} caption={recent[0] ? relative(recent[0].date, today, profile.format) : 'Start with a little thing'} tone="blue" icon={<History size={19} strokeWidth={1.7}/>}/>
    </section>
    <div className="mt-6 grid items-start gap-5 min-[1150px]:grid-cols-[1.08fr_1fr]">
      <section aria-labelledby="attention-title" className={`${surface} overflow-hidden`}>
        <SectionHeader id="attention-title" title="Needs attention" description="Promises coming up or past due." link="View all promises" to="/promises"/>
        {attention.length ? <ul className="divide-y divide-line">{attention.slice(0, 4).map(m => <PromiseRow key={m.id} item={m} compact/>)}</ul> : <Empty title="You're all caught up!" text="Nothing waiting on you right now." icon={<CircleCheck size={23}/>}/>}
      </section>
      <section aria-labelledby="recent-title" className={`${surface} overflow-hidden`}>
        <SectionHeader id="recent-title" title="Recently remembered" description="Little things you’ve taken care of." link="View all activity" to="/last-done"/>
        {recent.length ? <ul className="divide-y divide-line">{recent.slice(0, 4).map(m => <li key={m.id}><button onClick={() => open({ mode: 'detail', item: m })} className="flex min-h-[64px] w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-canvas focus-visible:outline-offset-[-3px] sm:px-5"><ActivityIcon item={m}/><span className="min-w-0 flex-1 wrap-break-word text-sm font-extrabold">{m.title}</span><span className="shrink-0 text-sm text-muted">{relative(m.date, today, profile.format)}</span></button></li>)}</ul> : <Empty title="Your history starts here." text="Record the little things. You'll thank yourself later." icon={<History size={23}/>}/>}
      </section>
    </div>
  </>
}
function SectionHeader({ id, title, description, link, to }: { id: string; title: string; description: string; link: string; to: string }) {
  return <div className="flex flex-wrap items-start justify-between gap-x-3 border-b border-line px-4 py-3.5 sm:px-5">
    <div className="py-1"><h2 id={id} className="text-[19px] font-extrabold tracking-[-.03em]">{title}</h2><p className="mt-0.5 text-sm text-muted">{description}</p></div>
    <Link to={to} className={linkStyle}>{link}<ArrowRight size={15}/></Link>
  </div>
}
function Empty({ title, text, icon, action }: { title: string; text: string; icon: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-center px-5 py-10 text-center"><IconTile>{icon}</IconTile><h3 className="mt-3 text-base font-extrabold">{title}</h3><p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{text}</p>{action && <div className="mt-4">{action}</div>}</div>
}
function Badge({ value }: { value: ReturnType<typeof status> }) {
  const styles = value === 'Overdue' ? 'bg-[#f7eceb] text-[#8a5454]' : value === 'Completed' ? 'bg-[#e8eff5] text-[#45637c]' : 'bg-[#f0edf7] text-[#65567e]'
  const dot = value === 'Overdue' ? 'bg-[#aa6f6f]' : value === 'Completed' ? 'bg-[#6b859d]' : 'bg-[#85749f]'
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold ${styles}`}><span className={`size-1.5 rounded-full ${dot}`}/>{value}</span>
}
function PromiseRow({ item, compact = false }: { item: Memory; compact?: boolean }) {
  const { today, profile, complete, open } = useMemory()
  const state = status(item, today)
  return <li className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-canvas sm:px-5">
    <IconTile tone={state === 'Overdue' && compact ? 'rose' : 'lavender'}><Bookmark size={17} strokeWidth={1.75}/></IconTile>
    <div className="min-w-[110px] flex-1">
      <p className="wrap-break-word text-sm font-extrabold">{item.title}</p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">{item.person && <><span>For {item.person}</span><span aria-hidden="true">·</span></>}<span className={state === 'Overdue' ? 'font-bold text-[#985b5b]' : ''}>{dueText(item, today, profile.format)}</span></p>
      {!compact && item.notes && <p className="mt-1 wrap-break-word text-sm text-muted">{item.notes}</p>}
    </div>
    {!compact && <Badge value={state}/>}
    <button className={`${iconButton} group border border-transparent hover:border-[#dce5ed]`} onClick={() => complete(item)} aria-label={item.done ? `Reopen ${item.title}` : `Mark ${item.title} complete`} title={item.done ? 'Reopen promise' : 'Mark complete'}>{item.done ? <CircleCheck size={20} className="text-action"/> : <span className="grid size-[19px] place-items-center rounded-full border border-[#9aacbd] text-transparent group-hover:text-action group-focus-visible:text-action"><Check size={12}/></span>}</button>
    {!compact && <details className="relative">
      <summary aria-label={`Actions for ${item.title}`} className={`${iconButton} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}><Ellipsis size={20}/></summary>
      <div className="absolute top-full right-0 z-10 w-36 rounded-xl border border-line bg-white p-1 shadow-md">
        {(['edit', 'delete'] as const).map(mode => <button key={mode} className={`min-h-11 w-full rounded-lg px-3 text-left text-sm font-bold capitalize hover:bg-canvas ${mode === 'delete' ? 'text-[#8a5454]' : ''}`} onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); open({ mode, item }) }}>{mode}</button>)}
      </div>
    </details>}
  </li>
}
function SearchField({ value, setValue, placeholder }: { value: string; setValue: (value: string) => void; placeholder: string }) {
  return <label className="relative block w-full sm:max-w-xs"><Search size={17} aria-hidden="true" className="absolute top-3.5 left-3.5 text-muted"/><span className="sr-only">{placeholder}</span><input type="search" className={`${field} pl-10`} value={value} onChange={e => setValue(e.target.value)} placeholder={placeholder}/></label>
}
function Filters({ options, value, select, label }: { options: { value: string; label: string }[]; value: string; select: (value: string) => void; label: string }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">{options.map(option => <button type="button" key={option.value} aria-pressed={value === option.value} onClick={() => select(option.value)} className={`min-h-11 rounded-[9px] border px-3 text-sm font-bold transition-colors ${value === option.value ? 'border-[#d6e2ec] bg-[#e6eef5] text-[#39556f]' : 'border-transparent text-muted hover:bg-canvas'}`}>{option.label}</button>)}</div>
}
function Promises() {
  const { memories, today, add } = useMemory()
  const location = useLocation()
  const selected = new URLSearchParams(location.search).get('status')
  return <PromiseList key={selected ?? 'all'} initial={selected ?? 'all'} items={memories.filter(m => m.kind === 'promise')} today={today} add={() => add('promise')}/>
}
function PromiseList({ initial, items, today, add }: { initial: string; items: Memory[]; today: string; add: () => void }) {
  const [filter, setFilter] = useState(initial)
  const [query, setQuery] = useState('')
  const options = [{ value: 'all', label: 'All' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'overdue', label: 'Overdue' }, { value: 'completed', label: 'Completed' }]
  if (initial === 'open') options.splice(1, 0, { value: 'open', label: 'Open' })
  if (initial === 'soon') options.splice(1, 0, { value: 'soon', label: 'Next 7 days' })
  const list = items.filter(m => `${m.title} ${m.person} ${m.notes}`.toLowerCase().includes(query.trim().toLowerCase()) && (filter === 'all' || (filter === 'open' ? !m.done : filter === 'soon' ? !m.done && !!m.date && dayDelta(m.date, today) >= 0 && dayDelta(m.date, today) <= 7 : status(m, today).toLowerCase() === filter)))
  return <><PageIntro title="Promises" description="Everything you've told someone you'll do, in one place." action={<button className={primary} onClick={add}><Plus size={18}/> Add Promise</button>}/>
    <section className={surface} aria-label="Promise list">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3 sm:p-4"><SearchField value={query} setValue={setQuery} placeholder="Search promises…"/><Filters options={options} value={filter} select={setFilter} label="Promise status"/></div>
      {list.length ? <ul className="divide-y divide-line pb-2">{list.map(m => <PromiseRow key={m.id} item={m}/>)}</ul> : <Empty icon={<Bookmark size={22}/>} title={!items.length ? 'No promises yet.' : 'No matching promises.'} text={!items.length ? "When you tell someone you'll do something, just tell me. I'll keep track." : 'Try a different search or reset your filters.'} action={<button className={secondary} onClick={!items.length ? add : () => { setFilter('all'); setQuery('') }}>{!items.length ? 'Add your first promise' : 'Reset filters'}</button>}/>}
    </section></>
}
function frequencyText(item: Memory) { return item.frequency === 'Custom' ? item.custom : `Repeats ${item.frequency.toLowerCase()}` }
function LastDone() {
  const { memories, today, profile, add, open } = useMemory()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [date, setDate] = useState('all')
  const items = memories.filter(m => m.kind === 'activity')
  const matches = items.filter(m => `${m.title} ${m.notes}`.toLowerCase().includes(query.trim().toLowerCase()) && (filter === 'all' || (filter === 'recurring' ? !!m.frequency : !m.frequency)) && (date === 'all' || (!!m.date && dayDelta(m.date, today) >= -Number(date))))
    .sort((a, b) => b.date.localeCompare(a.date))
  const groups = [...new Set(matches.map(m => m.date))]
  return <><PageIntro title="Last Done" description="A little history of all the things you've taken care of." action={<button className={primary} onClick={() => add('activity')}><Plus size={18}/> Add Activity</button>}/>
    <div className={`${surface} flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4`}>
      <SearchField value={query} setValue={setQuery} placeholder="Search activity…"/>
      <Filters options={[{ value: 'all', label: 'All activity' }, { value: 'recurring', label: 'Recurring' }, { value: 'single', label: 'One-time' }]} value={filter} select={setFilter} label="Activity type"/>
      <label className="flex items-center gap-2"><span className="sr-only">Activity date range</span><select value={date} onChange={e => setDate(e.target.value)} className={field}><option value="all">All dates</option><option value="6">Last 7 days</option><option value="29">Last 30 days</option><option value="89">Last 90 days</option></select></label>
    </div>
    {!matches.length && <div className={`${surface} mt-5`}><Empty icon={<History size={23}/>} title={!items.length ? 'Your history starts here.' : 'No matching activity.'} text={!items.length ? "Record the little things. You'll thank yourself later." : 'Try a different search or reset your filters.'} action={<button className={secondary} onClick={!items.length ? () => add('activity') : () => { setQuery(''); setFilter('all'); setDate('all') }}>{!items.length ? 'Add your first activity' : 'Reset filters'}</button>}/></div>}
    {groups.map(day => <section key={day} className="mt-6" aria-label={day || 'Routine not yet recorded'}><h2 className="mb-2.5 pl-1 text-xs font-extrabold tracking-[.14em] text-muted uppercase">{day ? relative(day, today, profile.format) : 'Routines · not yet recorded'}</h2><ul className={`${surface} divide-y divide-line overflow-hidden`}>
      {matches.filter(m => m.date === day).map(m => <li key={m.id}><button onClick={() => open({ mode: 'detail', item: m })} className="flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas focus-visible:outline-offset-[-3px] sm:px-5"><ActivityIcon item={m}/><span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1"><span className="min-w-0 wrap-break-word text-sm font-extrabold">{m.title}</span>{m.frequency && <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-soft px-2.5 py-1 text-xs font-bold text-[#45637c]"><Repeat2 size={14}/> {frequencyText(m)}</span>}{m.notes && <span className="basis-full wrap-break-word text-sm text-muted">{m.notes}</span>}</span><ChevronRight size={18} className="shrink-0 text-muted"/></button></li>)}
    </ul></section>)}
  </>
}

function Labeled({ name, children }: { name: string; children: ReactNode }) { return <label className="grid gap-1.5 text-sm font-extrabold">{name}{children}</label> }
function MemoryDialog({ panel, close, save, remove }: { panel: Panel; close: () => void; save: (item: Memory) => Promise<boolean>; remove: (item: Memory) => void }) {
  const { today, profile, open } = useMemory()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleField = useRef<HTMLInputElement>(null)
  const [item, setItem] = useState(panel.item)
  const [editing, setEditing] = useState(
    panel.mode !== 'review' ||
    !!panel.clarification ||
    (panel.item.kind === 'activity' && !panel.item.date)
  )
  const [saving, setSaving] = useState(false)
  const { mode, source } = panel
  const isPromise = item.kind === 'promise'
  const label = isPromise ? 'Promise' : 'Activity'
  const heading = mode === 'review' ? `I found ${isPromise ? 'a promise' : item.frequency ? 'a recurring activity' : 'an activity'}!` : mode === 'detail' ? item.title : mode === 'delete' ? 'Delete this memory?' : `${mode === 'add' ? 'Add' : 'Edit'} ${label.toLowerCase()}`
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => { el?.close() }
  }, [])
  function update(changes: Partial<Memory>) { setItem(p => ({ ...p, ...changes })) }
  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!item.title.trim()) {
      titleField.current?.setCustomValidity('Please enter a name for this memory.')
      titleField.current?.reportValidity()
      return
    }

    if (saving) return

    setSaving(true)

    const success = await save({
      ...item,
      title: item.title.trim(),
      person: item.person.trim(),
      notes: item.notes.trim(),
      custom: item.custom.trim(),
    })

    if (!success) {
      setSaving(false)
    }
  }
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); if (!saving) close() }} onClick={e => { if (e.target === dialog.current && !saving) close() }} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[520px] overflow-y-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-xl shadow-slate-900/12 backdrop:bg-[#233547]/35">
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3"><IconTile tone={isPromise ? 'lavender' : 'blue'}>{mode === 'review' ? <Sparkles size={20}/> : isPromise ? <Bookmark size={20}/> : <History size={20}/>}</IconTile><button type="button" disabled={saving} className={iconButton} aria-label="Close dialog" onClick={close}><X size={20}/></button></div>
      <h2 id="dialog-title" className="mt-3 wrap-break-word text-[25px] leading-tight font-extrabold tracking-[-.035em]">{heading}</h2>
      {mode === 'delete' ? <><p className="mt-2 text-sm leading-relaxed text-muted">“{item.title}” will be removed from your memory space. This can’t be undone.</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button className={secondary} onClick={close}>Cancel</button><button className={`${primary} bg-[#8a5454] hover:bg-[#734343]`} onClick={() => remove(item)}>Delete memory</button></div></> :
        mode === 'detail' ? <><p className="mt-2 text-sm text-muted">{item.date ? `Completed ${relative(item.date, today, profile.format).toLowerCase()} · ${displayDate(item.date, profile.format)}` : 'No completion recorded yet'}</p>{item.frequency && <p className="mt-3 flex items-center gap-2 text-sm font-bold text-action"><Repeat2 size={17}/>{frequencyText(item)}</p>}<div className="my-4 rounded-xl bg-canvas p-4"><p className="text-sm font-extrabold">Notes</p><p className="mt-1 wrap-break-word whitespace-pre-wrap text-sm text-muted">{item.notes || 'No notes yet.'}</p></div>
          <div className="flex flex-wrap gap-2"><button className={primary} onClick={() => open({ mode: 'add', item: { ...item, id: '', date: today } })}><Plus size={17}/> Record another completion</button><button className={secondary} onClick={() => open({ mode: 'edit', item })}>Edit details</button><button className={`${secondary} text-[#8a5454]`} onClick={() => open({ mode: 'delete', item })}>Delete</button></div></> :
          <form onSubmit={submit} className="mt-3">
            {mode === 'review' && (
              <>
                <p className="text-sm text-muted">
                  Review the details before adding this to your memory space.
                </p>

                {source && (
                  <blockquote className="mt-3 rounded-lg bg-canvas px-3 py-2.5 text-sm leading-relaxed break-words text-muted">
                    “{source}”
                  </blockquote>
                )}

                {panel.clarification && (
                  <div className="mt-3 rounded-lg border border-[#eadfc9] bg-[#fbf7ef] px-3 py-2.5 text-sm text-[#765f3d]">
                    <p className="font-bold">One thing to clarify</p>
                    <p className="mt-1">{panel.clarification}</p>
                  </div>
                )}
              </>
            )}
            {mode === 'review' && !editing ? <dl className="mt-4 grid gap-2.5 rounded-xl border border-line p-4 text-sm"><ReviewLine name="Type" value={isPromise ? 'Promise' : 'Last Done'}/><ReviewLine name={isPromise ? 'What' : 'Activity'} value={item.title}/>{isPromise && <ReviewLine name="For" value={item.person || 'Not specified'}/>}<ReviewLine name={isPromise ? 'Due date' : 'Completed'} value={relative(item.date, today, profile.format)}/>{item.frequency && <ReviewLine name="Frequency" value={item.frequency === 'Custom' ? item.custom : item.frequency}/>}</dl> :
              <fieldset disabled={saving} className="mt-4 grid gap-3">
                {mode === 'review' && <Labeled name="Memory type"><select value={item.kind} className={field} onChange={e => update({ kind: e.target.value as Kind, person: '', frequency: '', custom: '' })}><option value="promise">Promise</option><option value="activity">Last Done</option></select></Labeled>}
                <Labeled name={isPromise ? 'What do you need to do?' : 'What did you do?'}><input required ref={titleField} className={field} value={item.title} onChange={e => { e.target.setCustomValidity(''); update({ title: e.target.value }) }} placeholder={isPromise ? 'Send the gardening website' : 'Changed bedsheets'}/></Labeled>
                {isPromise && <Labeled name="Who did you promise? (optional)"><input className={field} value={item.person} onChange={e => update({ person: e.target.value })} placeholder="e.g. Sarah"/></Labeled>}
                <Labeled name={isPromise ? 'Due date (optional)' : 'When did you do it?'}><input type="date" required={!isPromise} max={isPromise ? undefined : today} className={field} value={item.date} onChange={e => update({ date: e.target.value })}/></Labeled>
                {!isPromise && <Labeled name="Does this activity repeat?"><select className={field} value={item.frequency} onChange={e => update({ frequency: e.target.value })}><option value="">Doesn’t repeat</option>{['Daily', 'Weekly', 'Monthly', 'Yearly', 'Custom'].map(freq => <option key={freq}>{freq}</option>)}</select></Labeled>}
                {!isPromise && item.frequency === 'Custom' && <Labeled name="Custom frequency"><input required className={field} placeholder="e.g. Every 6 weeks" value={item.custom} onChange={e => update({ custom: e.target.value })}/></Labeled>}
                <Labeled name="Notes (optional)"><textarea className={`${field} min-h-17 resize-y`} placeholder="Anything else worth remembering?" value={item.notes} onChange={e => update({ notes: e.target.value })}/></Labeled>
              </fieldset>}
            <div className="mt-5 flex flex-wrap justify-between gap-2">
              {mode === 'review' && !editing ? <button type="button" className={secondary} disabled={saving} onClick={() => { setEditing(true); requestAnimationFrame(() => titleField.current?.focus()) }}>Edit details</button> : <button type="button" className={secondary} disabled={saving} onClick={close}>Cancel</button>}
              <button className={primary} disabled={saving}>{saving ? <><LoaderCircle size={17} className="animate-spin"/> Saving…</> : <><Check size={17}/> {mode === 'review' ? 'Save memory' : mode === 'add' ? `Save ${label}` : 'Save changes'}</>}</button>
            </div>
          </form>}
    </div>
  </dialog>
}
function ReviewLine({ name, value }: { name: string; value: string }) {
  return <div className="grid grid-cols-[90px_minmax(0,1fr)] gap-2"><dt className="font-bold text-muted">{name}</dt><dd className="wrap-break-word font-extrabold">{value}</dd></div>
}
function Settings() {
  const { profile, setProfile, notify, signOut } = useMemory()
  const [draft, setDraft] = useState(profile)
  const zones = [...new Set([Intl.DateTimeFormat().resolvedOptions().timeZone, 'UTC', ...Intl.supportedValuesOf('timeZone')])]
  const update = (changes: Partial<Profile>) => setDraft(p => ({ ...p, ...changes }))
  return <><PageIntro title="Settings" description="Make this little memory space yours."/>
    <form onSubmit={e => { e.preventDefault(); if (!draft.name.trim()) return; setProfile({ ...draft, name: draft.name.trim() }); notify('Settings saved for this session.') }} className="grid max-w-3xl gap-4">
      <section className={`${surface} p-5 sm:p-6`} aria-labelledby="profile-title"><h2 id="profile-title" className="text-lg font-extrabold">Profile</h2><div className="mt-4 flex items-center gap-3"><Avatar name={draft.name}/><div><p className="text-sm font-extrabold">Profile avatar</p><p className="text-sm text-muted">Your initials update with your name.</p></div></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2"><Labeled name="Name"><input required className={field} value={draft.name} onChange={e => update({ name: e.target.value })}/></Labeled><Labeled name="Email"><input required type="email" className={field} value={draft.email} onChange={e => update({ email: e.target.value })}/></Labeled></div></section>
      <section className={`${surface} p-5 sm:p-6`} aria-labelledby="preferences-title"><h2 id="preferences-title" className="text-lg font-extrabold">Preferences</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Labeled name="Preferred timezone"><select className={field} value={draft.timezone} onChange={e => update({ timezone: e.target.value })}>{zones.map(zone => <option key={zone}>{zone}</option>)}</select></Labeled>
        <Labeled name="Date format"><select className={field} value={draft.format} onChange={e => update({ format: e.target.value })}><option>Friendly</option><option>Day first</option><option>ISO</option></select></Labeled></div>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line p-3"><Bell size={18} className="shrink-0 text-action"/><span className="flex-1 text-sm"><span className="block font-extrabold">Promise reminders</span><span className="block text-muted">Set your preference. This demo doesn’t send notifications.</span></span><input type="checkbox" checked={draft.notifications} onChange={e => update({ notifications: e.target.checked })} className="size-5 shrink-0 accent-action"/></label>
      </section>
      <div><button className={primary}><Check size={17}/> Save preferences</button></div>
    </form>
    <section className={`${surface} mt-5 max-w-3xl p-5 sm:p-6`} aria-labelledby="account-title"><h2 id="account-title" className="text-lg font-extrabold">Account</h2><p className="mt-1 mb-4 text-sm text-muted">Demo workspace · Memories and settings stay in this session and reset on reload.</p><button onClick={signOut} className={secondary}><LogOut size={17}/> Sign out of demo</button></section>
  </>
}
const router = createBrowserRouter([{ path: '/', Component: Layout, children: [
  { index: true, Component: Overview },
  { path: 'promises', Component: Promises },
  { path: 'last-done', Component: LastDone },
  { path: 'settings', Component: Settings },
  { path: '*', element: <><PageIntro title="Page not found" description="That page isn’t in your memory space."/><Link className={primary} to="/">Back to Overview</Link></> },
] }])
export default function App() { return <RouterProvider router={router}/> }
