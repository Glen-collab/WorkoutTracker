import React, { useMemo, useState } from 'react';
import { workoutStats } from '../../rules/metrics';
import MetricSheet, { InfoDot } from '../common/MetricSheet';

// Functional/corrective exercises — use tiered calorie system
// These may appear inside superset/triset blocks but should not use barbell-based tonnage
const FUNCTIONAL_PATTERNS = [
  /band.?walk/i, /monster.?walk/i, /lateral.?walk/i, /banded/i,
  /ankle.?mobility/i, /hip.?mobility/i, /shoulder.?mobility/i,
  /hip.?circle/i, /hip.?open/i, /hip.?sequence/i,
  /corrective/i, /prehab/i, /rehab/i,
  /wall.?slide/i, /wall.?angel/i, /wall.?sit/i,
  /t.?spine/i, /thoracic/i,
  /mini.?band/i, /resistance.?band/i,
  /clamshell/i, /clam/i,
  /fire.?hydrant/i,
  /glute.?bridge/i, /hip.?thrust(?!.*barbell)/i,
  /stability/i, /balance/i, /bosu/i,
  /brace/i, /breathing/i, /diaphragm/i,
  /ankle.?circuit/i, /mobility.?circuit/i,
  /sequence/i,
];

export function isFunctional(exerciseName) {
  if (!exerciseName) return false;
  return FUNCTIONAL_PATTERNS.some(p => p.test(exerciseName));
}

const s = {
  card: {
    background: '#fff',
    borderRadius: '12px',
    padding: '16px',
    marginTop: '16px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  },
  title: {
    margin: '0 0 12px 0',
    fontSize: '16px',
    fontWeight: '700',
    color: '#333',
  },
  row: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  stat: {
    flex: '1 1 auto',
    minWidth: '90px',
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    borderRadius: '10px',
    padding: '12px',
    textAlign: 'center',
    color: '#fff',
  },
  statLabel: {
    fontSize: '11px',
    fontWeight: '600',
    opacity: 0.85,
    marginBottom: '4px',
  },
  statValue: {
    fontSize: '18px',
    fontWeight: '800',
  },
  cardioStat: {
    flex: '1 1 auto',
    minWidth: '90px',
    background: 'linear-gradient(135deg, #f59e0b, #d97706)',
    borderRadius: '10px',
    padding: '12px',
    textAlign: 'center',
    color: '#fff',
  },
  coreStat: {
    flex: '1 1 auto',
    minWidth: '90px',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    borderRadius: '10px',
    padding: '12px',
    textAlign: 'center',
    color: '#fff',
  },
  empty: {
    fontSize: '13px',
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
};

// Tiles are plain divs; this makes one tappable without disturbing its look.
const tappable = { position: 'relative', cursor: 'pointer' };

export default function DailyTonnage({ blocks, maxes, trackingData, userWeight, userGender }) {
  // Which stat's explainer sheet is open (null = closed).
  const [infoKey, setInfoKey] = useState(null);
  const { tonnage, core_crunches: coreEquiv, cardio_minutes: minutes, cardio_miles: miles, est_calories: estCalories } = useMemo(
    () => workoutStats({ blocks, tracking: trackingData, maxes, profile: { weight: userWeight, gender: userGender } }),
    [blocks, maxes, trackingData, userWeight, userGender],
  );
  const cardio = { minutes, miles };

  const hasAnything = tonnage > 0 || cardio.minutes > 0 || cardio.miles > 0 || coreEquiv > 0 || estCalories > 0;

  return (
    <div style={s.card}>
      <h3 style={s.title}>{'\uD83D\uDCCA'} Today's Volume</h3>
      {!hasAnything && (
        <div style={s.empty}>Mark exercises complete to see your volume stats</div>
      )}
      <div style={s.row}>
        {tonnage > 0 && (
          <div style={{ ...s.stat, ...tappable }} onClick={() => setInfoKey('tonnage')} role="button" tabIndex={0}>
            <InfoDot />
            <div style={s.statLabel}>TOTAL TONNAGE</div>
            <div style={s.statValue}>{tonnage.toLocaleString()} lbs</div>
          </div>
        )}
        {coreEquiv > 0 && (
          <div style={{ ...s.coreStat, ...tappable }} onClick={() => setInfoKey('core')} role="button" tabIndex={0}>
            <InfoDot />
            <div style={s.statLabel}>CORE WORK</div>
            <div style={s.statValue}>{coreEquiv.toLocaleString()} crunches</div>
          </div>
        )}
        {cardio.minutes > 0 && (
          <div style={{ ...s.cardioStat, ...tappable }} onClick={() => setInfoKey('cardio_time')} role="button" tabIndex={0}>
            <InfoDot />
            <div style={s.statLabel}>CARDIO TIME</div>
            <div style={s.statValue}>{Math.round(cardio.minutes)} min</div>
          </div>
        )}
        {cardio.miles > 0 && (
          <div style={{ ...s.cardioStat, ...tappable }} onClick={() => setInfoKey('distance')} role="button" tabIndex={0}>
            <InfoDot />
            <div style={s.statLabel}>DISTANCE</div>
            <div style={s.statValue}>{cardio.miles.toFixed(1)} mi</div>
          </div>
        )}
        {estCalories > 0 && (
          <div
            style={{ ...s.stat, ...tappable, background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
            onClick={() => setInfoKey('calories')}
            role="button"
            tabIndex={0}
          >
            <InfoDot />
            <div style={s.statLabel}>EST. CALORIES</div>
            <div style={s.statValue}>{Math.round(estCalories)}</div>
          </div>
        )}
      </div>
      <MetricSheet infoKey={infoKey} onClose={() => setInfoKey(null)} />
    </div>
  );
}
