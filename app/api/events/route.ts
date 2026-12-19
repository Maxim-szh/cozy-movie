import { feed, message } from '@/lib/live';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  let dispose = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (data: string) => {
        try { controller.enqueue(encoder.encode(data)); } catch { dispose(); }
      };
      const timer = setInterval(() => send(': ping\n\n'), 15000);
      dispose = () => {
        clearInterval(timer);
        request.signal.removeEventListener('abort', dispose);
        if (feed.listeners.delete(send)) {
          try { controller.close(); } catch {}
        }
      };
      feed.listeners.add(send);
      request.signal.addEventListener('abort', dispose);
      if (request.signal.aborted) dispose();
      else send(message());
    },
    cancel() { dispose(); },
  });
  return new Response(body, { headers: {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store, no-transform',
    'Content-Encoding': 'identity',
    'X-Accel-Buffering': 'no',
  } });
}
