import { ChatWorkspace } from '@/components/chat-workspace'
import { isModelConfigured } from '@/lib/assistant'

export const dynamic = 'force-dynamic'

export default function Page() {
  return <ChatWorkspace modelConfigured={isModelConfigured()} />
}
