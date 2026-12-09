import { MotionConfig } from 'motion/react';
import { useMemo } from 'react';
import { YEAR } from '../config';
import { homeVsComp } from '../lib/stats/cross';
import { collectSolves, computeTrainingStats } from '../lib/stats/training';
import { applyExclusions } from '../lib/timer/exclude';
import { firstNameOf } from '../lib/names';
import { computeSeason } from '../lib/wca/season';
import { useApp } from '../state/app';
import { buildStory, crossEvents } from '../story/build';
import { autoMainEvent, resolveMainEvent } from '../story/mainEvent';
import Player from '../story/Player';
import { GenderCtx } from '../story/fmt';

export default function Story() {
  const { go, wca, timer, home, firstName, mainEventChoice, excluded, shared, exitShared, lite } = useApp();

  const cards = useMemo(() => {
    const wcaData = wca.status === 'ready' ? wca.data : null;
    const assignments = timer.status === 'ready' ? Object.values(timer.assignments) : [];
    // Les solves retirés à la main à l'écran Sessions ne comptent nulle part.
    const timerData = timer.status === 'ready' ? applyExclusions(timer.data, excluded) : null;
    const training = timer.status === 'ready' ? computeTrainingStats(timerData!, assignments, YEAR) : null;
    const mainEvent = resolveMainEvent(mainEventChoice, autoMainEvent(wcaData, timer.status === 'ready' ? timer : null, YEAR));
    const season = wcaData
      ? computeSeason(wcaData.results, wcaData.competitions, YEAR, { home: home ?? undefined, mainEvent, percentiles: wcaData.percentiles })
      : null;
    let cross = null;
    if (wcaData && timer.status === 'ready') {
      const tagged = collectSolves(timerData!, assignments).tagged;
      // Épreuve principale d'abord ; si elle n'a pas de quoi comparer, le 3x3.
      for (const ev of crossEvents(training, mainEvent)) {
        cross = homeVsComp(ev, tagged, wcaData.results, wcaData.competitions, YEAR);
        if (cross.comparisons.length) break;
      }
    }
    const name = wcaData ? firstNameOf(wcaData.person.person.name) : firstName.trim();
    return buildStory({ name, wca: wcaData, season, training, cross, home, mainEvent, year: YEAR, shared: shared !== null });
  }, [wca, timer, home, firstName, mainEventChoice, excluded, shared]);

  return (
    <MotionConfig reducedMotion="user">
      <GenderCtx.Provider value={wca.status === 'ready' ? wca.data.person.person.gender : undefined}>
        <Player cards={cards} lite={lite} onClose={() => (shared ? exitShared() : go(timer.status === 'ready' ? 'sessions' : 'home'))} />
      </GenderCtx.Provider>
    </MotionConfig>
  );
}
