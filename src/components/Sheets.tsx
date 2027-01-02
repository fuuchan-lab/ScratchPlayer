import { useState, type ReactNode } from 'react'
import { visibleFavorites, type Favorite, type ProjectRef } from '../favorites'
import { isAndroidApp } from '../adsense'
import type { Account } from '../hooks'
import { lang, setLang, t } from '../i18n'
import { thumbnail, type ProjectMeta } from '../scratch'
import qrUrl from '../qr.svg'
import { loadHistory, removeHistory, type ProjectConfig, type Settings } from '../store'
import { CloseIcon, HeartIcon, Hourglass } from './Icons'

const REPO_URL = 'https://github.com/fuuchan-lab/ScratchPlayer'

/** 下から出るパネル */
function Sheet({ title, sub, full, onClose, children }: { title: string; sub?: string; full?: boolean; onClose(): void; children: ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet${full ? ' sheet-full' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <h2>{title}</h2>
            {sub && <p className="muted">{sub}</p>}
          </div>
          <button type="button" className="iconbtn" aria-label={t('close')} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

function TextField(props: { label: string; value: string; placeholder: string; onChange(v: string): void }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        type="text"
        value={props.value}
        placeholder={props.placeholder}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  )
}

const KEY_NAMES = ['keyA', 'keyB', 'keyC', 'keyD'] as const

/** A〜D のキーの入力欄 */
function KeyFields({ value, placeholder, onChange }: { value: ProjectConfig; placeholder(name: (typeof KEY_NAMES)[number]): string; onChange(next: ProjectConfig): void }) {
  return (
    <div className="key-grid">
      {KEY_NAMES.map((name) => (
        <TextField key={name} label={t(name)} value={value[name]} placeholder={placeholder(name)} onChange={(v) => onChange({ ...value, [name]: v })} />
      ))}
    </div>
  )
}

function ProjectRow({ item, removeLabel, onRemove }: { item: ProjectRef; removeLabel: string; onRemove(): void }) {
  return (
    <li>
      <a href={`./?id=${item.id}`}>
        {item.image ? <img src={thumbnail(item.image, '216x162')} alt="" loading="lazy" decoding="async" /> : <span className="thumb-empty" />}
        <span className="row-text">
          <span className="row-title">{item.title || `#${item.id}`}</span>
          <span className="muted">
            {item.author} · #{item.id}
          </span>
        </span>
      </a>
      <button type="button" className="iconbtn" aria-label={removeLabel} onClick={onRemove}>
        <CloseIcon />
      </button>
    </li>
  )
}

/** お気に入りの 1 枚。絵をタップすると、その作品に切り替わる */
function ProjectCard({ item, active, removeLabel, onRemove }: { item: ProjectRef; active: boolean; removeLabel: string; onRemove(): void }) {
  return (
    <li className={active ? 'card-active' : undefined}>
      <a href={`./?id=${item.id}`}>
        {item.image ? <img src={thumbnail(item.image, '360x270')} alt="" loading="lazy" decoding="async" /> : <span className="thumb-empty" />}
        <span className="row-title">{item.title || `#${item.id}`}</span>
        <span className="muted">{item.author}</span>
      </a>
      <button type="button" className="card-remove" aria-label={removeLabel} onClick={onRemove}>
        <CloseIcon />
      </button>
    </li>
  )
}

interface AuthProps {
  account: Account | null
  connecting: boolean
  failed: boolean
  login(): void
  signOut(): void
}

/** ログインの案内、またはログイン中のアカウント */
function AccountBox({ auth }: { auth: AuthProps }) {
  if (auth.account) {
    return (
      <div className="account">
        {auth.account.avatarUrl && <img src={auth.account.avatarUrl} alt="" referrerPolicy="no-referrer" />}
        <div className="account-text">
          <strong>{auth.account.name ?? t('account')}</strong>
          <span className="muted">{t('savedToDrive')}</span>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={auth.signOut}>
          {t('logout')}
        </button>
      </div>
    )
  }
  return (
    <div className="login-box">
      <p className="muted">{t('loginLead')}</p>
      <button type="button" className="btn" disabled={auth.connecting} onClick={auth.login}>
        {auth.connecting ? (
          <>
            <Hourglass size={20} /> {t('connecting')}
          </>
        ) : (
          t('login')
        )}
      </button>
      {auth.failed && (
        <p className="error" role="alert">
          {t('loginFailed')}
        </p>
      )}
    </div>
  )
}

interface FavoritesProps {
  current: ProjectRef | null
  favorites: Favorite[]
  isCurrentFavorite: boolean
  syncing: boolean
  syncFailed: boolean
  auth: AuthProps
  onToggle(project: ProjectRef): void
  onClose(): void
}

export function FavoritesSheet(props: FavoritesProps) {
  const [history, setHistory] = useState(loadHistory)
  const shown = visibleFavorites(props.favorites)
  const { current } = props
  return (
    <Sheet title={t('favTitle')} full onClose={props.onClose}>
      {current && (
        <button type="button" className="btn btn-ghost btn-fav" onClick={() => props.onToggle(current)}>
          <HeartIcon filled={props.isCurrentFavorite} size={22} />
          {props.isCurrentFavorite ? t('favRemove') : t('favAdd')}
        </button>
      )}

      {props.syncing && (
        <p className="sync-note">
          <Hourglass size={20} /> {t('saving')}
        </p>
      )}
      {props.syncFailed && (
        <p className="error" role="alert">
          {t('syncFailed')}
        </p>
      )}

      {shown.length > 0 ? (
        <ul className="cards">
          {shown.map((item) => (
            <ProjectCard
              key={item.id}
              item={item}
              active={item.id === current?.id}
              removeLabel={t('favRemoveOne')}
              onRemove={() => props.onToggle(item)}
            />
          ))}
        </ul>
      ) : (
        <p className="muted">{t('favEmpty')}</p>
      )}

      <AccountBox auth={props.auth} />

      {history.length > 0 && (
        <section>
          <h3>{t('recent')}</h3>
          <ul className="rows">
            {history.map((item) => (
              <ProjectRow
                key={item.id}
                item={item}
                removeLabel={t('historyRemove')}
                onRemove={() => setHistory(removeHistory(item.id))}
              />
            ))}
          </ul>
        </section>
      )}
    </Sheet>
  )
}

interface SettingsProps {
  hasProject: boolean
  settings: Settings
  config: ProjectConfig
  /** 全作品共通の指定 */
  common: ProjectConfig
  onCommon(next: ProjectConfig): void
  auth: AuthProps
  syncing: boolean
  syncFailed: boolean
  onSettings(next: Settings): void
  onConfig(next: ProjectConfig): void
  /** ボタンの追加・移動を始める */
  onEdit(): void
  onClose(): void
}

export function SettingsSheet(props: SettingsProps) {
  const { hasProject, settings, config, common, onCommon, auth, syncing, syncFailed, onSettings, onConfig, onEdit, onClose } = props
  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <section>
        <h3>{t('commonKeys')}</h3>
        <p className="muted">{t('commonKeysHint')}</p>
        <KeyFields value={common} placeholder={() => t('keyHint')} onChange={onCommon} />
        <p className="muted">{t('keyNote')}</p>
        <p className="muted">{auth.account ? t('buttonsSynced') : t('buttonsLoginHint')}</p>
        {!hasProject && syncing && (
          <p className="sync-note">
            <Hourglass size={20} /> {t('saving')}
          </p>
        )}
        {!hasProject && syncFailed && (
          <p className="error" role="alert">
            {t('syncFailed')}
          </p>
        )}
      </section>

      {hasProject && (
        <section>
          <h3>{t('buttons')}</h3>
          <p className="muted">{t('buttonsHint')}</p>
          <div className="segment" role="group" aria-label={t('padMode')}>
            <span>{t('padMode')}</span>
            {(['auto', 'arrows', 'wasd'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={config.padMode === mode ? 'on' : ''}
                aria-pressed={config.padMode === mode}
                onClick={() => onConfig({ ...config, padMode: mode })}
              >
                {t(mode === 'auto' ? 'padAuto' : mode === 'arrows' ? 'padArrows' : 'padWasd')}
              </button>
            ))}
          </div>
          <KeyFields value={config} placeholder={(name) => common[name] || t('keyHint')} onChange={onConfig} />
          <p className="muted">{t('keyNote')}</p>
          <button type="button" className="btn btn-ghost" onClick={onEdit}>
            {t('editButtons')}
          </button>
          <p className="muted">{auth.account ? t('buttonsSynced') : t('buttonsLoginHint')}</p>
          {syncing && (
            <p className="sync-note">
              <Hourglass size={20} /> {t('saving')}
            </p>
          )}
          {syncFailed && (
            <p className="error" role="alert">
              {t('syncFailed')}
            </p>
          )}
        </section>
      )}

      <section>
        <h3>{t('play')}</h3>
        <Toggle label={t('vibrate')} checked={settings.vibrate} onChange={(v) => onSettings({ ...settings, vibrate: v })} />
        <Toggle label={t('fps60')} checked={settings.fps60} onChange={(v) => onSettings({ ...settings, fps60: v })} />
        <Toggle
          label={t('interpolation')}
          checked={settings.interpolation}
          onChange={(v) => onSettings({ ...settings, interpolation: v })}
        />
        <Toggle label={t('hqPen')} checked={settings.hqPen} onChange={(v) => onSettings({ ...settings, hqPen: v })} />
      </section>

      <section>
        <h3>{t('account')}</h3>
        <AccountBox auth={auth} />
      </section>

      <section>
        <div className="segment" role="group" aria-label={t('language')}>
          <span>{t('language')}</span>
          <button type="button" className={lang === 'ja' ? 'on' : ''} aria-pressed={lang === 'ja'} onClick={() => setLang('ja')}>
            日本語
          </button>
          <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            English
          </button>
        </div>
      </section>

      {/* 有償の Android アプリの中では、無料のウェブ版へ案内しないよう出さない */}
      {!isAndroidApp() && (
        <section>
          <h3>{t('qrTitle')}</h3>
          <figure className="qr">
            <img src={qrUrl} alt="QR: scratch.doitmyself.net" width="148" height="148" />
            <figcaption className="muted">{t('qrHint')}</figcaption>
          </figure>
        </section>
      )}

      <section className="about muted">
        <h3>{t('about')}</h3>
        <p>{t('disclaimer')}</p>
        <p>{t('privacy')}</p>
        <p>
          <a href="./privacy.html">{t('privacyPolicy')}</a> ・{' '}
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            {t('source')}
          </a>
        </p>
      </section>
    </Sheet>
  )
}

/** 作品の説明（題名をタップすると出る） */
export function InfoSheet({ id, meta, onClose }: { id: string; meta: ProjectMeta; onClose(): void }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: meta.title, url: location.href })
      else {
        await navigator.clipboard.writeText(location.href)
        setCopied(true)
      }
    } catch {
      // 共有をやめた時は何もしない
    }
  }
  return (
    <Sheet title={meta.title || `#${id}`} sub={meta.author ? `${t('by')}: ${meta.author}` : undefined} onClose={onClose}>
      {meta.instructions && (
        <section>
          <h3>{t('instructions')}</h3>
          <p className="pre">{meta.instructions}</p>
        </section>
      )}
      {meta.description && (
        <section>
          <h3>{t('notes')}</h3>
          <p className="pre">{meta.description}</p>
        </section>
      )}
      <section className="links">
        <a className="btn btn-ghost" href={`https://scratch.mit.edu/projects/${id}/`} target="_blank" rel="noreferrer">
          {t('openOnScratch')}
        </a>
        <button type="button" className="btn btn-ghost" onClick={() => void share()}>
          {copied ? t('copied') : t('share')}
        </button>
      </section>
    </Sheet>
  )
}
