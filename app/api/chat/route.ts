import { parseChat, reply } from '@/lib/assistant'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const input = parseChat(await request.json().catch(() => null))
  if (!input) return Response.json({ error: '请输入 1–1500 字，并选择有效的助手。' }, { status: 400 })

  const abort = new AbortController()
  const events = reply(input, AbortSignal.any([request.signal, abort.signal]))
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const frame = await events.next()
        if (abort.signal.aborted) return
        if (frame.done) return controller.close()
        controller.enqueue(encoder.encode(`event: ${frame.value.event}\ndata: ${JSON.stringify(frame.value.data)}\n\n`))
      } catch {
        if (abort.signal.aborted) return
        controller.enqueue(encoder.encode('event: error\ndata: {"text":"暂时无法回复，请稍后重试。"}\n\n'))
        controller.close()
      }
    },
    async cancel() {
      abort.abort()
      await events.return(undefined)
    },
  })

  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } })
}
