import { recommendations } from '@/lib/assistant'
import { isAgent } from '@/lib/chat'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!isAgent(body?.agent) || typeof body?.message !== 'string' || body.message.length > 1500) {
    return Response.json({ error: '推荐问参数无效。' }, { status: 400 })
  }
  return Response.json({ questions: recommendations(body.agent, body.message.trim()) })
}
