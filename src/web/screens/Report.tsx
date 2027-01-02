import { useState } from 'react';
import type { State } from '../../shared/types.ts';
import { exportData } from '../exportData.ts';
import { useI18n } from '../prefs.ts';
import { Button, Card, Title } from '../ui.tsx';
import { Analytics } from './Analytics.tsx';

/** "Eksport & Hisobot" moduli: oylik solishtirma + CSV/JSON eksport. */
export function Report({ state }: { state: State }) {
  const { t } = useI18n();
  const [info, setInfo] = useState('');
  const run = async (f: 'csv' | 'json') => setInfo(await exportData(state, f, t));
  return <>
    <Card className="space-y-2">
      <Title>{t('set.data')}</Title>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="soft" onClick={() => void run('csv')}>{t('set.csv')}</Button>
        <Button kind="soft" onClick={() => void run('json')}>{t('set.json')}</Button>
      </div>
      <p className="text-sm text-hint">{t('rep.hint')}</p>
      {info && <p role="status" className="text-sm">{info}</p>}
    </Card>
    <Analytics state={state} />
  </>;
}
