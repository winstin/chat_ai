export const agents = {
  hotel: { name: '酒店礼宾', description: '找酒店 · 比选住宿', placeholder: '问问附近酒店、住宿预算或出行建议…' },
  travel: { name: '出行向导', description: '目的地 · 行前准备', placeholder: '问问目的地交通、住宿区域或行前准备…' },
} as const

export type Agent = keyof typeof agents
export type HistoryMessage = { role: 'user' | 'assistant'; content: string }
export type ChatInput = { agent: Agent; message: string; history: HistoryMessage[] }
export type Hotel = { name: string; area: string; description: string; price: number; tags: string[] }
export type Guide = { title: string; items: { title: string; text: string }[] }
export type Action =
  | { type: 'hotel-list'; city: string; hotels: Hotel[] }
  | { type: 'guide'; guide: Guide }

export type ChatEvent =
  | { event: 'thinking' | 'delta' | 'error'; data: { text: string } }
  | { event: 'actions'; data: Action[] }
  | { event: 'done'; data: { source: 'demo' | 'model' } }

export function isAgent(value: unknown): value is Agent {
  return value === 'hotel' || value === 'travel'
}

export const defaultQuestions = {
  hotel: [
    { icon: 'hotel', title: '大阪难波住哪里？', description: '找交通方便、预算内的酒店', message: '帮我找大阪难波附近每晚 800 港币以内的酒店' },
    { icon: 'map', title: '东京住宿怎么选？', description: '从区域、交通和预算入手', message: '推荐几家东京交通方便的酒店' },
    { icon: 'wallet', title: '香港性价比住宿', description: '按预算看看不同街区', message: '帮我找香港每晚 900 港币以内的酒店' },
    { icon: 'plane', title: '新加坡周末住哪里？', description: '挑一个方便游玩的落脚点', message: '推荐几家适合周末出游的新加坡酒店' },
  ],
  travel: [
    { icon: 'plane', title: '日本行前准备', description: '整理证件和抵达后的安排', message: '第一次去日本，需要做哪些行前准备？' },
    { icon: 'map', title: '东京交通指南', description: '从机场进城到市区出行', message: '给我一份东京交通指南' },
    { icon: 'hotel', title: '大阪区域指南', description: '了解难波和梅田怎么选', message: '第一次去大阪，有哪些实用攻略？' },
    { icon: 'wallet', title: '新加坡出行清单', description: '提前准备交通和日常支付', message: '给我一份新加坡旅行准备清单' },
  ],
} as const
