import { Body, Controller, Headers, Logger, Post, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'crypto';
import { ChatGraph, ChatSource } from './chat.graph';
import { supabase } from '../../config/supabase.config';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SESSIONS = 500;

/**
 * POST /chat/stream  (Server-Sent Events)
 *   body: { message: string, language?: 'en' | 'am', sessionId?: uuid }
 *   events: {type:'meta'} · {type:'token', text} · {type:'done', sources, sessionId} · {type:'error', message}
 *
 * Conversation memory is kept in RAM per sessionId (same as before: it resets on server restart).
 * Each finished exchange is also written to chat_history (best effort, never blocks the answer).
 */
@Controller('chat')
export class ChatStreamController {
  private readonly logger = new Logger(ChatStreamController.name);
  private readonly sessions = new Map<string, string[]>();
  private readonly hits = new Map<string, number[]>();

  /**
   * Sliding-window limit kept in memory (resets when the server restarts; fine for one server).
   * Anonymous visitors are limited by IP address, signed-in users by account.
   * Tune with CHAT_RATE_PER_MIN and CHAT_RATE_PER_DAY in .env. Behind a proxy or host, call app.set('trust proxy', 1) in main.ts so the real IP is seen.
   */
  private limited(key: string, perMin: number, perDay: number): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < 86_400_000);
    const lastMinute = recent.filter((t) => now - t < 60_000).length;
    if (lastMinute >= perMin || recent.length >= perDay) {
      this.hits.set(key, recent);
      return true;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.hits.delete(this.hits.keys().next().value as string);
    return false;
  }

  constructor(private readonly chatGraph: ChatGraph) {}

  private async userIdFromAuth(authHeader?: string): Promise<string | null> {
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return null;
    try {
      const { data, error } = await supabase.auth.getUser(token);
      return error ? null : data.user?.id ?? null;
    } catch {
      return null;
    }
  }

  private remember(sessionId: string, user: string, assistant: string) {
    const prev = this.sessions.get(sessionId) ?? [];
    this.sessions.delete(sessionId); // re-insert = most recently used
    this.sessions.set(sessionId, [...prev, `User: ${user}`, `Assistant: ${assistant.slice(0, 300)}`].slice(-6));
    if (this.sessions.size > MAX_SESSIONS) this.sessions.delete(this.sessions.keys().next().value as string);
  }

  @Post('stream')
  async stream(
    @Body() body: { message?: string; language?: string; sessionId?: string },
    @Headers('authorization') authHeader: string | undefined,
    @Req() req: any,
    @Res() res: Response,
  ) {
    // limits first, so a flood is refused before any work (or AI cost) happens
    const userId0 = await this.userIdFromAuth(authHeader);
    const perMin = Number(process.env.CHAT_RATE_PER_MIN ?? (userId0 ? 20 : 8));
    const perDay = Number(process.env.CHAT_RATE_PER_DAY ?? (userId0 ? 300 : 60));
    if (this.limited(userId0 ? `u:${userId0}` : `ip:${req?.ip ?? 'unknown'}`, perMin, perDay)) {
      res.status(429).json({ success: false, message: 'Too many questions. Please wait a minute and try again.' });
      return;
    }

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const language: 'en' | 'am' = body?.language === 'am' ? 'am' : 'en';
    const sessionId = body?.sessionId && UUID_RE.test(body.sessionId) ? body.sessionId : randomUUID();

    if (!message || message.length > 1000) {
      res.status(400).json({ success: false, message: 'Message must be 1-1000 characters.' });
      return;
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // stops nginx-style proxies from buffering the stream
    res.flushHeaders();

    let clientGone = false;
    res.on('close', () => {
      clientGone = true;
    });
    const send = (event: unknown) => {
      if (!clientGone) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      const userIdPromise = Promise.resolve(userId0);
      const history = this.sessions.get(sessionId) ?? [];
      let finalResponse = '';
      let finalSources: ChatSource[] = [];

      for await (const evt of this.chatGraph.stream(message, language, history)) {
        if (clientGone) break;
        if (evt.type === 'done') {
          finalResponse = evt.response;
          finalSources = evt.sources;
          send({ type: 'done', sources: evt.sources, sessionId });
        } else {
          send(evt);
        }
      }

      if (finalResponse) {
        this.remember(sessionId, message, finalResponse);
        const userId = await userIdPromise;
        const { error } = await supabase.from('chat_history').insert([
          {
            user_id: userId,
            user_message: message,
            ai_response: finalResponse,
            language_used: language,
            session_id: sessionId,
            sources: finalSources,
          },
        ]);
        if (error) this.logger.warn(`chat_history insert failed: ${error.message}`);
      }
    } catch (error) {
      this.logger.error(`Stream failed: ${error instanceof Error ? error.message : error}`);
      send({
        type: 'error',
        message: language === 'am' ? 'ይቅርታ፣ ስህተት ተፈጥሯል።' : 'Sorry, something went wrong. Please try again.',
      });
    } finally {
      res.end();
    }
  }
}
