import request, { ADMIN_API_PREFIX } from '@/utils/http'

/** Java 只签发一次性 MCP 委托。问题直接交给同机 AstrBot，不传后台登录凭据。 */
export async function chatWithAgent(prompt: string): Promise<{ answer: string }> {
  const grant = await request.post<{ ticket?: string; message?: string }>({
    url: `${ADMIN_API_PREFIX}/agent/ticket`
  })
  if (!grant.ticket) return { answer: grant.message || '请先在目标群授权。' }

  const response = await fetch('/nnm-agent/turn', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(70000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, ticket: grant.ticket })
  })
  if (!response.ok) throw new Error('智能体暂不可用')
  const reply = await response.json()
  if (typeof reply?.answer !== 'string') throw new Error('智能体没有返回有效回答')
  return { answer: reply.answer }
}
