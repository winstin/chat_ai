'use client'

import { Building2, Compass, Globe2, MapPin, Menu, MessageSquare, Plane, Plus, Send, Sparkles, Square, Wallet, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { agents, defaultQuestions, isAgent, type Action, type Agent, type ChatEvent, type HistoryMessage } from '@/lib/chat'
import { readSse } from '@/lib/sse'

type Turn = HistoryMessage & { id: string; actions?: Action[]; error?: string; source?: 'demo' | 'model' }
type Session = { id: string; agent: Agent; turns: Turn[] }

const storageKey = 'travel-chat-sessions-v1'
const agentIcons = { hotel: Building2, travel: Globe2 }
const questionIcons = { hotel: Building2, map: MapPin, wallet: Wallet, plane: Plane }

function restoredSessions(): Session[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (Array.isArray(saved)) return saved.filter(item => item && typeof item.id === 'string' && isAgent(item.agent) && Array.isArray(item.turns)).slice(0, 30)
  } catch {
    // Storage can be disabled in a private browsing context.
  }
  return []
}

function ResultCards({ actions }: { actions: Action[] }) {
  return <div className="results">
    {actions.map((action, index) => action.type === 'hotel-list' ? (
      <section key={index} className="result-group" aria-label={`${action.city}的示例酒店`}>
        <div className="result-heading"><Building2 size={17} /><h3>{action.city}住宿</h3><span>示例价格</span></div>
        <div className="hotel-grid">
          {action.hotels.map(hotel => <article className="hotel-card" key={hotel.name}>
            <span className="hotel-area"><MapPin size={13} />{hotel.area}</span>
            <h4>{hotel.name}</h4>
            <p>{hotel.description}</p>
            <div className="hotel-tags">{hotel.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
            <div className="hotel-price">HK${hotel.price.toLocaleString('en-HK')} <small>／晚</small></div>
          </article>)}
        </div>
      </section>
    ) : (
      <section key={index} className="result-group guide">
        <div className="result-heading"><Globe2 size={17} /><h3>{action.guide.title}</h3></div>
        {action.guide.items.map(item => <details key={item.title} open><summary>{item.title}</summary><p>{item.text}</p></details>)}
      </section>
    ))}
  </div>
}

export function ChatWorkspace({ modelConfigured }: { modelConfigured: boolean }) {
  const [agent, setAgent] = useState<Agent>('hotel')
  const [sessions, setSessions] = useState<Session[]>([])
  const [ready, setReady] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [stage, setStage] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [followUps, setFollowUps] = useState<string[]>([])
  const [drawer, setDrawer] = useState(false)
  const request = useRef<AbortController | null>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const followScroll = useRef(true)
  const activeSession = sessions.find(session => session.id === activeId)
  const turns = activeSession?.turns
  const currentAgent = agents[agent]
  const SelectedIcon = agentIcons[agent]

  useEffect(() => {
    setSessions(restoredSessions())
    setReady(true)
    return () => request.current?.abort()
  }, [])

  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(storageKey, JSON.stringify(sessions)) } catch { /* Continue with in-memory history. */ }
  }, [ready, sessions])

  useEffect(() => {
    const element = transcript.current
    if (element && followScroll.current) element.scrollTop = element.scrollHeight
  }, [turns, stage, followUps])

  function changeView(nextAgent: Agent, nextId: string | null) {
    request.current?.abort()
    request.current = null
    setPendingId(null)
    setStage('')
    setAgent(nextAgent)
    setActiveId(nextId)
    setDraft('')
    setFollowUps([])
    setDrawer(false)
    followScroll.current = true
  }

  function updateTurn(sessionId: string, turnId: string, update: (turn: Turn) => Turn) {
    setSessions(previous => previous.map(session => session.id === sessionId ? {
      ...session,
      turns: session.turns.map(turn => turn.id === turnId ? update(turn) : turn),
    } : session))
  }

  async function send(message: string) {
    const text = message.trim()
    if (!text || text.length > 1500 || request.current) return
    const abort = new AbortController()
    request.current = abort
    const sessionId = activeId ?? crypto.randomUUID()
    const assistantId = crypto.randomUUID()
    const history = (turns || []).filter(turn => turn.content && !turn.error).slice(-12).map(({ role, content }) => ({ role, content }))
    const currentTurns: Turn[] = [
      ...(turns || []),
      { id: crypto.randomUUID(), role: 'user', content: text },
      { id: assistantId, role: 'assistant', content: '' },
    ]
    followScroll.current = true
    setSessions(previous => [{ id: sessionId, agent, turns: currentTurns.slice(-80) }, ...previous.filter(session => session.id !== sessionId)].slice(0, 30))
    setActiveId(sessionId)
    setDraft('')
    setStage('正在读取问题…')
    setPendingId(assistantId)
    setFollowUps([])

    let completed = false
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent, message: text, history }),
        signal: abort.signal,
      })
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error || '助手暂时无法连接，请重试。')
      }

      for await (const frame of readSse(response.body)) {
        if (abort.signal.aborted) break
        const event = { event: frame.event, data: JSON.parse(frame.data) } as ChatEvent
        switch (event.event) {
          case 'thinking': setStage(event.data.text); break
          case 'delta': {
            const chunk = event.data.text
            updateTurn(sessionId, assistantId, turn => ({ ...turn, content: turn.content + chunk }))
            break
          }
          case 'actions': {
            const actions = event.data
            updateTurn(sessionId, assistantId, turn => ({ ...turn, actions }))
            break
          }
          case 'error': throw new Error(event.data.text)
          case 'done': {
            completed = true
            const source = event.data.source
            updateTurn(sessionId, assistantId, turn => ({ ...turn, source }))
            break
          }
        }
      }
      if (!completed && !abort.signal.aborted) throw new Error('连接提前结束了，可以重发这条消息。')
      if (completed && !abort.signal.aborted) {
        const suggestionResponse = await fetch('/api/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agent, message: text }),
          signal: abort.signal,
        }).catch(() => null)
        if (suggestionResponse?.ok) {
          const result = await suggestionResponse.json().catch(() => null)
          if (request.current === abort && Array.isArray(result?.questions)) setFollowUps(result.questions)
        }
      }
    } catch (error) {
      if (!abort.signal.aborted) {
        updateTurn(sessionId, assistantId, turn => ({ ...turn, error: error instanceof Error ? error.message : '消息未发送，请重试。' }))
      }
    } finally {
      if (abort.signal.aborted && !completed) updateTurn(sessionId, assistantId, turn => ({ ...turn, error: '已停止生成。' }))
      if (request.current === abort) {
        request.current = null
        setPendingId(null)
        setStage('')
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void send(draft)
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send(draft)
    }
  }

  return (
    <div className="workspace">
      {drawer && <button className="drawer-backdrop" type="button" aria-label="关闭侧栏" onClick={() => setDrawer(false)} />}
      <aside className={`sidebar${drawer ? ' sidebar-open' : ''}`} aria-label="对话导航">
        <div className="brand"><span className="brand-icon"><Compass size={25} strokeWidth={1.9} /></span><span>旅伴 <strong>AI</strong></span></div>
        <button className="new-chat" type="button" onClick={() => changeView(agent, null)}><Plus size={19} />新建对话</button>
        <nav className="agents" aria-label="选择助手">
          <h2>助手</h2>
          {(Object.keys(agents) as Agent[]).map(key => {
            const AgentIcon = agentIcons[key]
            return <button type="button" key={key} className={`agent${agent === key ? ' agent-active' : ''}`} aria-pressed={agent === key} onClick={() => key === agent ? setDrawer(false) : changeView(key, null)}>
              <span className="agent-icon"><AgentIcon size={19} /></span><span><b>{agents[key].name}</b><small>{agents[key].description}</small></span>
            </button>
          })}
        </nav>
        <nav className="history" aria-label="最近对话">
          <h2>最近对话</h2>
          {sessions.length === 0 && <p>完成一次提问后，对话会显示在这里。</p>}
          {sessions.map(session => {
            const title = session.turns.find(turn => turn.role === 'user')?.content || '对话'
            return <button type="button" key={session.id} className={`history-item${session.id === activeId ? ' history-active' : ''}`} title={title} onClick={() => session.id !== activeId ? changeView(session.agent, session.id) : setDrawer(false)}><MessageSquare size={16} /><span>{title}</span></button>
          })}
        </nav>
        <div className="privacy">对话记录保存在当前浏览器</div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="topbar-title">
            <button className="menu-button icon-button" type="button" aria-label={drawer ? '关闭对话导航' : '打开对话导航'} aria-expanded={drawer} onClick={() => setDrawer(value => !value)}>{drawer ? <X size={21} /> : <Menu size={21} />}</button>
            <SelectedIcon size={19} /><h1>{currentAgent.name}</h1>
          </div>
          <span className="environment"><span />{modelConfigured ? '模型已配置' : '本地演示'}</span>
        </header>
        <div className="conversation" ref={transcript} onScroll={event => { const element = event.currentTarget; followScroll.current = element.scrollHeight - element.scrollTop - element.clientHeight < 90 }}>
          {!turns?.length ? (
            <div className="welcome content-width">
              <section className={`hero${agent === 'travel' ? ' hero-travel' : ''}`}>
                <div className="hero-copy">
                  <h2>{agent === 'hotel' ? <>下一站，<br />住哪里？</> : <>下一站，<br />去哪儿？</>}</h2>
                  <p>{agent === 'hotel' ? '告诉我目的地和预算，一起找到适合这趟旅程的住宿。' : '从市区交通到行前清单，一起把旅行安排清楚。'}</p>
                </div>
              </section>
              <section className="suggestions" aria-labelledby="suggestion-title">
                <h2 id="suggestion-title">你可以这样问</h2>
                <div className="suggestion-grid">
                  {defaultQuestions[agent].map(question => {
                    const Icon = questionIcons[question.icon]
                    return <button type="button" key={question.title} className={`suggestion suggestion-${question.icon}`} onClick={() => void send(question.message)}>
                      <span className="suggestion-icon"><Icon size={21} strokeWidth={1.8} /></span>
                      <span><b>{question.title}</b><small>{question.description}</small></span>
                    </button>
                  })}
                </div>
              </section>
            </div>
          ) : (
            <div className="messages content-width">
              {turns.map(turn => turn.role === 'user' ? <div className="user-row" key={turn.id}><p>{turn.content}</p></div> : (
                <article className="assistant-row" key={turn.id}>
                  <div className="assistant-avatar"><Sparkles size={19} /></div>
                  <div className="answer">
                    <div className="answer-label">{currentAgent.name}{turn.source === 'demo' && <span>示例回复</span>}</div>
                    {turn.content && <p className="answer-text">{turn.content}</p>}
                    {turn.id === pendingId && !turn.content && <p className="thinking" role="status"><span />{stage}</p>}
                    {turn.actions && <ResultCards actions={turn.actions} />}
                    {turn.error && <p className="message-error" role="status">{turn.error}</p>}
                  </div>
                </article>
              ))}
              {followUps.length > 0 && <div className="follow-ups" aria-label="推荐追问">{followUps.map(question => <button key={question} type="button" disabled={!!pendingId} onClick={() => void send(question)}>{question}</button>)}</div>}
            </div>
          )}
        </div>
        <div className="composer-region">
          <div className="content-width">
            <form className="composer" onSubmit={submit}>
              <textarea rows={2} value={draft} maxLength={1500} onChange={event => setDraft(event.target.value)} onKeyDown={handleKey} placeholder={currentAgent.placeholder} aria-label="输入你的问题" />
              {pendingId ? <button type="button" className="send-button" onClick={() => request.current?.abort()} aria-label="停止生成"><Square size={17} fill="currentColor" /></button>
                : <button type="submit" className="send-button" aria-label="发送消息" disabled={!draft.trim()}><Send size={19} /></button>}
            </form>
            <p className="composer-note">酒店及价格为示例 · Shift + Enter 换行</p>
          </div>
        </div>
      </main>
    </div>
  )
}
