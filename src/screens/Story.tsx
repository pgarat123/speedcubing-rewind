import { MotionConfig } from 'motion/react';
import { useMemo } from 'react';
import { YEAR } from '../config';
import { homeVsComp } from '../lib/stats/cross';
import { collectSolves, computeTrainingStats } from '../lib/stats/training';
import { computeSeason } from '../lib/wca/season';
import { useApp } from '../state/app';
import { buildStory, crossEvent } from '../story/build';
import Player from '../story/Player';

export default function Story() {
  const { go, wca, timer, home, firstName } = useApp();

  const cards = useMemo(() => {
    const wcaData = wca.status === 'ready' ? wca.data : null;
    const assignments = timer.status === 'ready' ? Object.values(timer.assignments) : [];
    const training = timer.status === 'ready' ? computeTrainingStats(timer.data, assignments, YEAR) : null;
    const season = wcaData ? computeSeason(wcaData.results, wcaData.competitions, YEAR, home ?? undefined) : null;
    const cross =
      wcaData && timer.status === 'ready'
        ? homeVsComp(crossEvent(training), collectSolves(timer.data, assignments).tagged, wcaData.results, wcaData.competitions, YEAR)
        : null;
    const name = wcaData ? (wcaData.person.person.name.split(' ')[0] ?? '') : firstName.trim();
    return buildStory({ name, wca: wcaData, season, training, cross, home });
  }, [wca, timer, home, firstName]);

  return (
    <MotionConfig reducedMotion="user">
      <Player cards={cards} onClose={() => go(timer.status === 'ready' ? 'sessions' : 'home')} />
    </MotionConfig>
  );
}
