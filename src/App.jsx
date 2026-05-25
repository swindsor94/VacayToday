import { useState, useEffect } from 'react';
import { useTripState } from './hooks/useTripState.js';
import { Header } from './components/Header.jsx';
import { BudgetBar } from './components/BudgetBar.jsx';
import { Tabs } from './components/Tabs.jsx';
import { HotelsTab } from './components/HotelsTab.jsx';
import { FlightsTab } from './components/FlightsTab.jsx';
import { ActivitiesTab } from './components/ActivitiesTab.jsx';
import { DiningTab } from './components/DiningTab.jsx';
import { SightsTab } from './components/SightsTab.jsx';
import { MyTripTab } from './components/MyTripTab.jsx';
import { safeCall, claude } from './lib/claudeApi.js';

const TABS = [
  { id: 'hotels', label: 'Hotels', icon: '🏨' },
  { id: 'flights', label: 'Flights', icon: '✈️' },
  { id: 'activities', label: 'Activities', icon: '🎯' },
  { id: 'dining', label: 'Dining', icon: '🍽' },
  { id: 'sights', label: 'Sights', icon: '🗺' },
  { id: 'mytrip', label: 'My Trip', icon: '📋' },
];

export default function App() {
  const state = useTripState();
  const [activeTab, setActiveTab] = useState('hotels');
  const [searchToken, setSearchToken] = useState(0);
  const [overview, setOverview] = useState('');
  const [overviewLoading, setOverviewLoading] = useState(false);

  const triggerSearch = () => {
    setSearchToken((t) => t + 1);
    if (state.trip?.destination) loadOverview(state.trip);
  };

  async function loadOverview(trip) {
    setOverviewLoading(true);
    const r = await safeCall(
      () => claude.tripOverview({
        destination: trip.destination,
        checkIn: trip.checkIn,
        checkOut: trip.checkOut,
        departureAirport: trip.departureAirport,
      }),
      { overview: '' },
    );
    setOverview(r?.overview || '');
    setOverviewLoading(false);
  }

  // Reset overview when switching trips
  useEffect(() => { setOverview(''); }, [state.activeId]);

  if (!state.trip) return null;

  const tabProps = { state, searchToken };

  return (
    <div className="app">
      <Header state={state} onSearch={triggerSearch} />
      <BudgetBar trip={state.trip} />

      {(overview || overviewLoading) && (
        <div className="overview-banner">
          {overviewLoading ? (
            <div className="overview-skeleton" />
          ) : (
            <p>{overview}</p>
          )}
        </div>
      )}

      <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

      <main className="tab-content">
        <div key={activeTab} className="tab-pane">
          {activeTab === 'hotels' && <HotelsTab {...tabProps} />}
          {activeTab === 'flights' && <FlightsTab {...tabProps} />}
          {activeTab === 'activities' && <ActivitiesTab {...tabProps} />}
          {activeTab === 'dining' && <DiningTab {...tabProps} />}
          {activeTab === 'sights' && <SightsTab {...tabProps} />}
          {activeTab === 'mytrip' && <MyTripTab {...tabProps} />}
        </div>
      </main>
    </div>
  );
}
