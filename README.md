# 旅伴 AI

参考 H5 AIGenie 的双助手、结构化工具结果和 SSE 交互方式实现的独立 Next.js 应用。

## 启动

需要 Node.js 20.9 或以上。

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:3000`。可以试「大阪难波每晚 800 港币以内的酒店」，也可以切换到出行向导，试「第一次去日本，需要做哪些行前准备？」。

默认用本地示例数据，可直接体验聊天流程。酒店名称、房价和目录均为示例。此版本包含住宿筛选和行前指南，实时库存、订单、语音和图片识别未接入。

## 接入模型

复制 `.env.example` 为 `.env.local`，设置 `AI_API_KEY`、`AI_MODEL` 和兼容 Chat Completions API 的 `AI_BASE_URL`，然后重启服务。Node 服务端通过 `@langchain/openai` 的 `ChatOpenAI.stream()` 请求模型。配置后，当前问题、近期对话和匹配到的示例数据会发送给所配置的服务商以生成回复。结构化卡片仍由服务端目录生成。模型在回复开始前失败时，应用使用本地回复。

## 运行流程

1. `components/chat-workspace.tsx` 发送当前问题、助手类型和近期会话，并把对话记录保存在当前浏览器。
2. `app/api/chat/route.ts` 校验输入，调用 `lib/assistant.ts` 判断场景和获取数据，返回 `thinking`、`delta`、`actions`、`done` SSE 事件。错误使用 `error` 事件。
3. `lib/catalog.ts` 提供演示住宿和目的地指南。`components/chat-workspace.tsx` 渲染酒店卡片或指南，完成后调用 `app/api/recommend/route.ts` 获取追问。

```bash
npm run build
npm run typecheck
```
