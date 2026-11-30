import { ChatOpenAI } from '@langchain/openai'
import { agents, defaultQuestions, isAgent, type Action, type Agent, type ChatEvent, type ChatInput, type HistoryMessage } from './chat'
import { destinations, japanGuide } from './catalog'

export function parseChat(value: unknown): ChatInput | null {
  if (!value || typeof value !== 'object') return null
  const { agent, message, history } = value as Record<string, unknown>
  if (!isAgent(agent) || typeof message !== 'string' || !message.trim() || message.length > 1500) return null
  const recent = Array.isArray(history) ? history.slice(-12).filter(isHistoryMessage) : []
  return { agent, message: message.trim(), history: recent }
}

function isHistoryMessage(value: unknown): value is HistoryMessage {
  if (!value || typeof value !== 'object') return false
  const { role, content } = value as Record<string, unknown>
  return (role === 'user' || role === 'assistant') && typeof content === 'string' && content.length <= 4000
}

function findDestination(text: string) {
  return destinations.find(destination => destination.aliases.test(text))
}

function getDestination({ agent, message, history }: ChatInput) {
  const explicit = findDestination(message)
  if (explicit) return explicit
  if (!/这些|这几|哪家|预算|便宜|交通|附近|区域|住哪里|每晚|以内/.test(message)) return undefined
  if (agent === 'travel' && /日本|japan/i.test(message)) return undefined
  return [...history].reverse().filter(turn => turn.role === 'user').map(turn => findDestination(turn.content)).find(Boolean)
}

function plan(input: ChatInput): { stage: string; answer: string; actions: Action[]; needsLivePolicy?: boolean } {
  const { agent, message } = input
  const destination = getDestination(input)
  if (/签证|簽證|免签|免簽|visa|落地签|落地簽/i.test(message)) {
    return { stage: '整理需要核对的信息…', answer: '签证和免签条件取决于护照、旅行目的和停留时间。请以目的地使领馆或移民部门当日公布的信息为准。你可以先准备出发及返回日期、护照类型和过境安排，再逐项核对。', actions: [], needsLivePolicy: true }
  }

  if (agent === 'hotel' && destination) {
    const amount = message.replace(/(?<=\d),(?=\d)/g, '').match(/(\d{2,6})\s*(?:港[币幣]|hkd|元|以内|以下)|(?:HK\$|HKD|预算|預算)\s*(\d{2,6})/i)
    const budget = amount ? Number(amount[1] || amount[2]) : undefined
    const area = message.match(/难波|難波|梅田|新宿|上野|银座|銀座|油麻地|尖沙咀|牛车水|牛車水|滨海湾|濱海灣/)?.[0]
    const normalizedArea = area?.replace('難', '难').replace('銀', '银').replace('車', '车').replace('濱', '滨').replace('灣', '湾')
    const results = destination.hotels.filter(hotel => (!normalizedArea || hotel.area.includes(normalizedArea)) && (budget === undefined || hotel.price <= budget))
    const place = normalizedArea || destination.name
    const answer = results.length
      ? `在${place}的示例目录里，找到 ${results.length} 家住宿${budget !== undefined ? `符合每晚 HK$${budget} 以内的预算` : ''}。可以先比较区域和交通，再按你的行程选落脚点。\n\n卡片里的酒店和价格为演示数据。`
      : `${place}的示例目录里暂无同时符合这些条件的酒店。可以扩大到同城其他区域，或调整每晚预算再试。`
    return { stage: `正在筛选${place}的示例住宿…`, answer, actions: results.length ? [{ type: 'hotel-list', city: place, hotels: results }] : [] }
  }

  if (agent === 'travel' && (destination || /日本|japan/i.test(message))) {
    const guide = destination ? { title: `${destination.name}实用指南`, items: destination.guide } : japanGuide
    return { stage: '正在整理目的地指南…', answer: `我整理了一份${guide.title.includes('日本') ? '日本' : destination?.name}行前参考，涵盖交通、住宿或抵达当天的准备。`, actions: [{ type: 'guide', guide }] }
  }

  return {
    stage: '正在理解你的问题…',
    answer: agent === 'hotel'
      ? '我可以按区域和预算筛选大阪、东京、香港和新加坡的示例酒店。告诉我你想去的城市，或者试试「大阪难波每晚 800 港币以内」。'
      : '我可以整理日本、东京、大阪、香港和新加坡的行前指南。告诉我你的目的地，并补充你关注的交通、住宿区域或行前准备。',
    actions: [],
  }
}

function modelConfig() {
  const key = process.env.AI_API_KEY?.trim()
  const model = process.env.AI_MODEL?.trim()
  const baseUrl = process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1'
  return key && model ? { key, model, baseUrl } : null
}

export function isModelConfigured() {
  return Boolean(modelConfig())
}

async function* modelText(config: NonNullable<ReturnType<typeof modelConfig>>, input: ChatInput, result: ReturnType<typeof plan>, signal: AbortSignal) {
  const baseURL = config.baseUrl.replace(/\/+$/, '')
  const { protocol } = new URL(baseURL)
  if (protocol !== 'https:' && protocol !== 'http:') throw new Error('Invalid provider protocol')
  const system = `你是旅行产品里的${agents[input.agent].name}。用用户的语言回答，默认简体中文。使用简短段落和纯文本。目录里的酒店名称和房价是演示数据。涉及房价、库存、实时信息、订单或签证时，说明你无法核实，禁止编造。若提供了参考数据，只能依据参考数据概述结果，保留演示说明。`
  const reference = result.actions.length ? `\n\n服务端参考数据：${JSON.stringify(result.actions)}` : ''
  const model = new ChatOpenAI({
    apiKey: config.key,
    model: config.model,
    configuration: { baseURL },
    useResponsesApi: false,
    streamUsage: false,
    maxRetries: 0,
  })
  const chunks = await model.stream([
    { role: 'system', content: system },
    ...input.history,
    { role: 'user', content: input.message + reference },
  ], { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) })
  for await (const chunk of chunks) {
    if (chunk.text) yield chunk.text
  }
}

export async function* reply(input: ChatInput, signal: AbortSignal): AsyncGenerator<ChatEvent> {
  const result = plan(input)
  yield { event: 'thinking', data: { text: result.stage } }
  const config = modelConfig()
  let source: 'demo' | 'model' = 'demo'
  if (config && !result.needsLivePolicy) {
    try {
      for await (const text of modelText(config, input, result, signal)) {
        source = 'model'
        yield { event: 'delta', data: { text } }
      }
    } catch {
      if (signal.aborted) return
      if (source === 'model') {
        yield { event: 'error', data: { text: '模型回复中断了，可以重发这条消息。' } }
        return
      }
    }
  }
  if (source === 'demo') {
    for (const text of result.answer.match(/.{1,10}|\n/gu) ?? []) {
      if (signal.aborted) return
      yield { event: 'delta', data: { text } }
      await new Promise(resolve => setTimeout(resolve, 18))
    }
  }
  if (result.actions.length) yield { event: 'actions', data: result.actions }
  yield { event: 'done', data: { source } }
}

export function recommendations(agent: Agent, message?: string) {
  if (!message) return defaultQuestions[agent].map(question => question.message)
  const city = findDestination(message)?.name
  if (!city) return defaultQuestions[agent].slice(0, 2).map(question => question.message)
  return agent === 'hotel'
    ? [`${city}住哪个区域比较方便？`, `推荐${city}每晚 1000 港币以内的酒店`]
    : [`第一次去${city}住哪个区域方便？`, `给我一份${city}市区交通指南`]
}
