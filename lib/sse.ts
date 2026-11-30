export async function* readSse(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      let separator = /\r?\n\r?\n/.exec(buffer)
      while (separator) {
        const lines = buffer.slice(0, separator.index).split(/\r?\n/)
        buffer = buffer.slice(separator.index + separator[0].length)
        const event = lines.find(line => line.startsWith('event:'))?.slice(6).trim() || 'message'
        const data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
        if (data) yield { event, data }
        separator = /\r?\n\r?\n/.exec(buffer)
      }
      if (done) break
    }
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}
