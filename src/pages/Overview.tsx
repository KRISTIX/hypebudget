// Dashboard: greeting, TikTok input, wallet, learning overview, recent analyses, next actions.
import { ArrowRight, BookOpen, Brain, CalendarCheck, Clock, Coins, Plus, ScanSearch, Sparkles, Target, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApi, fmtDate, daysUntil } from '../api.ts';
import { useApp, Card, Badge, HC, Button, PageSkeleton, ErrorBox, Label, Ring, Progress, SKILL_STATUS, Disclaimer } from '../ui.tsx';
import { TikTokInput } from './Research.tsx';

const ACTION_ICON: Record<string, any> = { check: Target, lesson: BookOpen, group: Users, review: Brain, challenge: Trophy, analyze: ScanSearch };

export default function Overview() {
  const { me } = useApp();
  const { data: o, error, reload } = useApi('/overview');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!o) return <PageSkeleton />;
  const w = o.wallet; const h = new Date(w.serverNow).getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const msg = !o.totalCases ? 'Ready to turn today’s hype into tomorrow’s knowledge?'
    : o.plan?.next ? `You have ${o.totalCases} analys${o.totalCases > 1 ? 'es' : 'is'} and a study plan in progress (${o.plan.progressPct}% done).`
    : `You've researched ${o.totalCases} investment${o.totalCases > 1 ? 's' : ''}. Keep building the evidence habit.`;
  const assessed = o.profile.skills.filter((s: any) => s.pct != null).sort((a: any, b: any) => b.pct - a.pct);
  return (
    <div className="space-y-6">
      <div className="rise"><h1 className="text-2xl sm:text-3xl font-extrabold">{greet}, {me?.user?.name}.</h1><p className="text-ink2 mt-1">{msg}</p></div>

      {o.actions.length > 0 && <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {o.actions.map((a: any, i: number) => { const I = ACTION_ICON[a.kind] ?? Sparkles; return (
          <Link key={i} to={a.link} className={`group rounded-2xl border p-4 transition-colors ${i === 0 ? 'border-lime/50 bg-lime/8 hover:bg-lime/12' : 'border-line bg-card hover:border-mute'}`}>
            <div className="flex items-center justify-between"><I className={`size-5 ${i === 0 ? 'text-limeink' : 'text-ink2'}`} /><ArrowRight className="size-4 text-mute group-hover:translate-x-0.5 transition-transform" /></div>
            <div className="font-semibold mt-3 text-sm">{a.title}</div><div className="text-xs text-ink2 mt-0.5 line-clamp-2">{a.text}</div>
          </Link>); })}
      </div>}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2"><TikTokInput big /></div>
        <Card className="space-y-4 border-gold/30">
          <div className="flex justify-between items-start"><Label>Credit wallet</Label><Coins className="size-5 text-gold" /></div>
          <div><HC n={w.total} size="lg" /><div className="text-xs text-mute">available HypeCredits{w.reserved ? ` · ${w.reserved} reserved` : ''}</div></div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['Free', w.free], ['Subscription', w.subscription], ['Purchased', w.purchased]].map(([l, n]) => <div key={l as string} className="rounded-xl bg-bg2 border border-line py-2"><div className="font-bold tabular">{n}</div><div className="text-[11px] text-mute">{l}</div></div>)}
          </div>
          <div className="text-xs text-ink2 space-y-1">
            <div className="flex items-center gap-1.5"><Clock className="size-3.5" />Free credits reset to 100 in {daysUntil(w.nextFreeRefillAt, w.serverNow)} days ({fmtDate(w.nextFreeRefillAt)})</div>
            {w.subscriptionPeriodEnd && <div className="flex items-center gap-1.5"><CalendarCheck className="size-3.5" />Subscription renews {fmtDate(w.subscriptionPeriodEnd)}</div>}
          </div>
          <div className="flex gap-2"><Button variant="gold" size="sm" to="/app/wallet#store"><Plus className="size-4" />Add credits</Button><Button variant="ghost" size="sm" to="/app/wallet">Transaction history</Button></div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-1 space-y-4">
          <div className="flex justify-between"><Label>Learning overview</Label><Brain className="size-5 text-edu" /></div>
          {o.profile.observations === 0 ? <div className="text-sm text-ink2 space-y-3">
            <p>Complete your first analysis and knowledge check to discover your personalized learning profile.</p>
            <Button size="sm" variant="edu" to="/app/analyze">Start with a TikTok</Button>
          </div> : <>
            <div className="flex items-center gap-4"><Ring value={o.profile.overall} color="var(--edu)" sub="estimated" /><div className="text-sm"><div className="font-semibold">{o.profile.assessedCount} of 12 skills assessed</div><div className="text-ink2 text-xs">{o.profile.observations} observations so far</div></div></div>
            {assessed.length > 0 && <div className="text-sm space-y-1.5">
              <div className="flex justify-between gap-2"><span className="text-ink2">Strongest assessed</span><span className="font-medium text-right">{assessed[0].short} · {assessed[0].pct}%</span></div>
              <div className="flex justify-between gap-2"><span className="text-ink2">Weakest assessed</span><span className="font-medium text-right">{assessed.at(-1).short} · {assessed.at(-1).pct}%</span></div>
            </div>}
            <Button size="sm" variant="secondary" to="/app/profile">Open knowledge profile</Button>
          </>}
        </Card>
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex justify-between"><Label>Study plan</Label><CalendarCheck className="size-5 text-edu" /></div>
          {!o.plan ? <p className="text-sm text-ink2">Your plan appears after onboarding or your first knowledge check.</p> : <>
            <div><div className="font-semibold">{o.plan.title}</div><div className="flex items-center gap-3 mt-2"><Progress value={o.plan.progressPct} tone="edu" className="flex-1" /><span className="text-sm tabular text-ink2">{o.plan.completed}/{o.plan.total}</span></div></div>
            {o.plan.next && <div className="rounded-xl border border-line bg-bg2 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div><div className="text-xs text-mute">Next recommended session</div><div className="font-semibold">{o.plan.next.title}</div><div className="text-xs text-ink2 mt-0.5">{o.plan.next.minutes} min · {o.plan.next.difficulty}</div></div>
              <Button size="sm" variant={o.plan.next.allowed ? 'primary' : 'secondary'} to={`/app/lessons/${o.plan.next.lessonId}`}>{o.plan.next.access === 'free_eligible' ? 'Start free session' : o.plan.next.allowed ? 'Continue' : 'View'}</Button>
            </div>}
            {o.profile.skills.some((s: any) => s.pct != null) && <div className="flex flex-wrap gap-1.5">{o.profile.skills.map((s: any) => <Badge key={s.id} tone={SKILL_STATUS[s.status].tone}>{s.short}{s.pct != null && ` ${s.pct}%`}</Badge>)}</div>}
          </>}
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="flex justify-between items-center px-5 py-4 border-b border-line"><h2 className="font-bold">Recent analyses</h2><Link to="/app/analyses" className="text-sm text-teal hover:underline">View all</Link></div>
        {!o.cases.length ? <p className="p-6 text-sm text-ink2">No research yet. Use the box above — the NovaTech sample shows the complete workflow.</p> :
          <div className="divide-y divide-line/60">{o.cases.slice(0, 5).map((c: any) => (
            <Link key={c.id} to={c.modules.length ? `/app/cases/${c.id}` : `/app/cases/${c.id}/research`} className="flex items-center gap-4 px-5 py-3 hover:bg-elev/50">
              <div className="flex-1 min-w-0"><div className="font-semibold flex items-center gap-2">{c.asset}{c.group && <Users className="size-3.5 text-teal" />}{c.isDemo && <Badge tone="warn">demo</Badge>}</div><div className="text-xs text-ink2 truncate">{c.claim}</div></div>
              <div className="hidden sm:block text-xs text-mute">{fmtDate(c.createdAt)}</div><HC n={c.credits} /><ArrowRight className="size-4 text-mute" />
            </Link>))}</div>}
      </Card>
      <Disclaimer />
    </div>
  );
}
