// HypeCoach: the tutor panel used in lessons and reports. Uses live AI when configured, otherwise rule-based explanations.
import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { post } from './api.ts';
import { Badge, Button, cx, inputCls } from './ui.tsx';

type Msg = { role: 'user' | 'assistant'; content: string };
export default function Coach({ lessonId, caseId, lastWrong, compact }: { lessonId?: string; caseId?: string; lastWrong?: any; compact?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<{ mode?: string; remaining?: number | null; note?: string }>({});
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length]);
  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    const history = msgs.slice(-8);
    setMsgs(m => [...m, { role: 'user', content: q }]); setText(''); setBusy(true);
    try {
      const r = await post('/coach', { lessonId, caseId, message: q, history, lastWrong });
      setMsgs(m => [...m, { role: 'assistant', content: r.reply }]); setMeta(r);
    } catch (e: any) { setMsgs(m => [...m, { role: 'assistant', content: e.message }]); }
    finally { setBusy(false); }
  };
  const quick = ['Explain more simply', 'Give me another example', 'How do I recognise this in a TikTok?', 'What should I investigate next?', ...(lastWrong ? ['Why was my answer wrong?'] : [])];
  return (
    <div className="flex flex-col rounded-2xl border border-edu/30 bg-card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-edu/8">
        <div className="flex items-center gap-2"><div className="size-7 rounded-lg bg-edu/20 grid place-items-center"><Bot className="size-4 text-edu" /></div><span className="font-semibold">HypeCoach</span></div>
        {meta.mode && <Badge tone={meta.mode === 'ai' ? 'edu' : 'mute'}>{meta.mode === 'ai' ? <><Sparkles className="size-3" />AI tutor</> : 'Rule-based explanations'}</Badge>}
      </div>
      <div className={cx('p-4 space-y-3 overflow-y-auto', compact ? 'max-h-72' : 'max-h-96')} aria-live="polite">
        {!msgs.length && <p className="text-sm text-ink2">Stuck on something? Ask about a term, request a simpler explanation, or ask how to spot this in a video. Using HypeCoach is recorded as “assisted” — it never affects your independent scores.</p>}
        {msgs.map((m, i) => <div key={i} className={cx('text-sm rounded-xl px-3 py-2 whitespace-pre-wrap max-w-[90%]', m.role === 'user' ? 'ml-auto bg-elev' : 'bg-edu/10 border border-edu/20')}>{m.content}</div>)}
        {busy && <div className="flex gap-1 px-3 py-2" aria-label="HypeCoach is typing">{[0, 1, 2].map(i => <span key={i} className="size-1.5 rounded-full bg-edu pulse-dot" style={{ animationDelay: `${i * .15}s` }} />)}</div>}
        <div ref={end} />
      </div>
      <div className="px-4 pb-2 flex gap-1.5 flex-wrap">{quick.map(q => <button key={q} onClick={() => ask(q)} disabled={busy} className="text-xs rounded-full border border-line px-2.5 py-1 text-ink2 hover:border-edu hover:text-ink">{q}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); ask(text); }} className="flex gap-2 p-3 border-t border-line">
        <input value={text} onChange={e => setText(e.target.value)} maxLength={800} placeholder="Ask HypeCoach…" className={inputCls} aria-label="Ask HypeCoach" />
        <Button variant="edu" disabled={!text.trim()} loading={busy} aria-label="Send"><Send className="size-4" /></Button>
      </form>
      {(meta.note || meta.remaining != null) && <p className="px-4 pb-3 text-[11px] text-mute">{meta.note}{meta.note && meta.remaining != null && ' · '}{meta.remaining != null && `${meta.remaining} messages left today`}</p>}
    </div>
  );
}
