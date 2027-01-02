import * as L from '../../shared/logic.ts';
import { goalName } from '../../shared/i18n.ts';
import type { State } from '../../shared/types.ts';
import { useI18n } from '../prefs.ts';
import type { Mutate } from '../store.ts';
import type { SheetKind } from '../sheets.tsx';
import { Button, Card, Progress, Segmented, Title } from '../ui.tsx';
import { NumberField } from './Settings.tsx';

/** "Aqlli Zaxira" moduli: tejash foizi, yaxshi oy bonusi, moliyaviy yostiqcha. */
export function Reserve({ state, mutate, open }: { state: State; mutate: Mutate; open(k: SheetKind): void }) {
  const { t, lang } = useI18n();
  const s = state.settings, cur = s.currency;
  const set = (patch: Partial<typeof s>) => mutate(st => ({ ...st, settings: { ...st.settings, ...patch } }));
  const stats = L.monthStats(state, L.monthOf(L.today()));
  const cushion = state.goals.find(g => g.emergency);
  const saved = cushion ? L.goalSaved(state, cushion.id) : 0;
  const presets: [string, string][] = [['10', '10%'], ['15', '15%'], ['20', '20%']];
  return <>
    <Card className="space-y-3">
      <Title>{t('set.percent')}</Title>
      <Segmented value={presets.some(([v]) => Number(v) === s.percent) ? String(s.percent) : ''} options={presets as [string, string][]} onChange={v => set({ percent: Number(v) })} />
      <NumberField label={t('set.percent')} value={s.percent} max={100} onSave={percent => set({ percent })} />
      <NumberField label={t('set.bonus')} value={s.bonusShare} max={100} onSave={bonusShare => set({ bonusShare })} />
      <p className="text-sm text-hint">{t('res.how')}</p>
    </Card>
    <Card>
      <p className="eyebrow text-hint">{t('dash.saving')}</p>
      <p className="hero-num mt-1 text-4xl">{L.money(stats.saved, cur, lang)}</p>
      <p className="mt-1 text-sm text-hint">{t('res.thisMonth', { v: `${stats.savingRate}%` })}</p>
    </Card>
    {cushion && <Card>
      <Title>{goalName(lang, cushion)}</Title>
      <Progress value={saved / Math.max(1, cushion.target)} />
      <p className="mt-2 text-sm">{L.money(saved, cushion.currency, lang)} <span className="text-hint">/ {L.money(cushion.target, cushion.currency, lang)}</span></p>
    </Card>}
    <Button kind="saving" className="w-full" onClick={() => open('saving')}>{t('btn.toSaving')}</Button>
  </>;
}
