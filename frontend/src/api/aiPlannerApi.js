import client from '@/api/client';

/** AI 생성은 오래 걸릴 수 있어 서버 제한(180초)보다 조금 길게 기다린다 */
const AI_TIMEOUT_MS = 190000;

export const createAiPlan = (request) =>
  client.post('/ai-planner', request, { timeout: AI_TIMEOUT_MS }).then((res) => res.data);
