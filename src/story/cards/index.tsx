import type { ReactNode } from 'react';
import type { CardSpec } from '../build';
import type { ChromeProps } from '../CardFrame';
import { HomeVsCompCard, RecapCard } from './recap';
import { CommunityCard, OffYearCard, OldestPrCard, SeniorityCard } from './people';
import { DrillsCard, InviteCard, MarathonCard, MonthCard, ProgressCard, TrainingCard, WhenCard } from './training';
import { BiggestCard, CompetitionsCard, EventsCard, HighlightCard, IntroCard, JumpCard, RecordsCard, RouteCard, StaffCard } from './wca';

export function renderCard(card: CardSpec, chrome: ChromeProps): ReactNode {
  switch (card.id) {
    case 'intro': return <IntroCard card={card} chrome={chrome} />;
    case 'competitions': return <CompetitionsCard card={card} chrome={chrome} />;
    case 'seniority': return <SeniorityCard card={card} chrome={chrome} />;
    case 'community': return <CommunityCard card={card} chrome={chrome} />;
    case 'route': return <RouteCard card={card} chrome={chrome} />;
    case 'biggest': return <BiggestCard card={card} chrome={chrome} />;
    case 'staff': return <StaffCard card={card} chrome={chrome} />;
    case 'events': return <EventsCard card={card} chrome={chrome} />;
    case 'records': return <RecordsCard card={card} chrome={chrome} />;
    case 'offYear': return <OffYearCard card={card} chrome={chrome} />;
    case 'oldestPr': return <OldestPrCard card={card} chrome={chrome} />;
    case 'jump': return <JumpCard card={card} chrome={chrome} />;
    case 'highlight': return <HighlightCard card={card} chrome={chrome} />;
    case 'training': return <TrainingCard card={card} chrome={chrome} />;
    case 'invite': return <InviteCard card={card} chrome={chrome} />;
    case 'when': return <WhenCard card={card} chrome={chrome} />;
    case 'month': return <MonthCard card={card} chrome={chrome} />;
    case 'marathon': return <MarathonCard card={card} chrome={chrome} />;
    case 'drills': return <DrillsCard card={card} chrome={chrome} />;
    case 'progress': return <ProgressCard card={card} chrome={chrome} />;
    case 'homeVsComp': return <HomeVsCompCard card={card} chrome={chrome} />;
    case 'recap': return <RecapCard card={card} chrome={chrome} />;
  }
}
