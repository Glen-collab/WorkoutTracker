import React, { useState } from 'react';
import { getBlockTypeName, getBlockIcon, getCircuitTypeName } from '../../utils/trackerHelpers';
import ExerciseCard from './ExerciseCard';

const s = {
  card: {
    background: '#fff',
    borderRadius: '12px',
    marginBottom: '14px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  headerExpanded: {
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    color: '#fff',
    padding: '14px 16px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCollapsed: {
    background: 'linear-gradient(135deg, #b8c6ff, #c9a0dc)',
    color: '#fff',
    padding: '14px 16px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontWeight: '600',
    fontSize: '15px',
  },
  badge: {
    background: 'rgba(255,255,255,0.25)',
    borderRadius: '12px',
    padding: '2px 10px',
    fontSize: '12px',
    fontWeight: '600',
  },
  arrow: { fontSize: '14px', fontWeight: '700' },
  body: { padding: '14px 16px' },
  themeCard: {
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    color: '#fff',
    borderRadius: '10px',
    padding: '16px',
    marginBottom: '12px',
    whiteSpace: 'pre-wrap',
    fontSize: '14px',
    lineHeight: '1.5',
  },
  circuitConfig: {
    background: '#f3e5f5',
    borderRadius: '8px',
    padding: '10px 14px',
    marginBottom: '12px',
    fontSize: '14px',
    fontWeight: '600',
    color: '#6a1b9a',
  },
  notesCard: {
    background: '#fffde7',
    borderLeft: '4px solid #fbc02d',
    borderRadius: '6px',
    padding: '10px 14px',
    marginBottom: '12px',
    fontSize: '13px',
    color: '#555',
  },
  clientNotes: {
    width: '100%',
    padding: '10px 12px',
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    fontSize: '14px',
    minHeight: '60px',
    boxSizing: 'border-box',
    resize: 'vertical',
    marginTop: '10px',
  },
  clientNotesLabel: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#777',
    marginTop: '12px',
  },
};

function getCircuitConfigText(block) {
  const name = getCircuitTypeName(block.circuitType);
  // Builder saves: block.timeLimit, block.rounds, block.workInterval, block.restInterval
  const time = block.timeLimit || block.circuitDuration;
  const rounds = block.rounds || block.circuitRounds;

  if (block.circuitType === 'amrap') return `${name} - ${time || '?'} min`;
  if (block.circuitType === 'fortime') {
    const parts = [`${rounds || '?'} rounds`];
    if (time) parts.push(`(${time} cap)`);
    return `${name} - ${parts.join(' ')}`;
  }
  if (block.circuitType === 'emom') return `${name} - ${time || '?'} min`;
  if (block.circuitType === 'tabata') {
    const work = block.workInterval || '20s';
    const rest = block.restInterval || '10s';
    return `${name} - ${time || '?'} min (${work} on / ${rest} off)`;
  }
  if (block.circuitType === 'chipper') return name;
  if (block.circuitType === 'rounds') return `${name} - ${rounds || '?'} rounds`;
  return name;
}

// Previous-week exercise lookup by NAME across all blocks. Programs often
// add a warmup block or reorder exercises from week to week, which breaks
// any positional index lookup (the user would see blank or wrong-exercise
// carryover). Searching by name survives reorderings completely.
function findPrevExByName(previousWeekWorkout, name) {
  if (!previousWeekWorkout?.data?.blocks || !name) return null;
  for (const b of previousWeekWorkout.data.blocks) {
    const hit = (b.exercises || []).find(ex => ex?.name === name);
    if (hit) return hit;
  }
  return null;
}

// Every exercise of that name last week: the cardio hints pick the one with the same amount.
function findAllPrevByName(previousWeekWorkout, name) {
  if (!previousWeekWorkout?.data?.blocks || !name) return [];
  return previousWeekWorkout.data.blocks.flatMap((b) => (b.exercises || []).filter((ex) => ex?.name === name));
}

export default function BlockCard({
  block,
  blockIndex,
  maxes,
  userName,
  savedBlockData,
  previousWeekBlock,      // same-index block (still passed for legacy fallback)
  previousWeekWorkout,    // full prev-week workout for name-based search
  trackingData,
  onUpdateTracking,
  sprintPBs,
  onSaveSprintPB,
  onSaveSwap,
  onMarkComplete,
  onSetRecommendation,
  recommendations,
  prefillReps,
}) {
  const [expanded, setExpanded] = useState(false);
  const isTheme = block.type === 'theme';

  return (
    <div style={s.card}>
      <div
        style={expanded ? s.headerExpanded : s.headerCollapsed}
        onClick={() => setExpanded(!expanded)}
      >
        <div style={s.headerLeft}>
          <span>{getBlockIcon(block.type)}</span>
          <span>{getBlockTypeName(block.type)}</span>
          {block.exercises?.length > 0 && (
            <span style={s.badge}>{block.exercises.length}</span>
          )}
        </div>
        <span style={s.arrow}>{expanded ? '\u25BC' : '\u25B6'}</span>
      </div>

      {expanded && (
        <div style={s.body}>
          {isTheme && block.video && (
            <iframe src={block.video} title="A video from your coach" allow="fullscreen" allowFullScreen
              style={{ width: '100%', aspectRatio: '16 / 9', border: 'none', borderRadius: '10px', background: '#000', marginBottom: '12px' }} />
          )}
          {isTheme && block.themeText && (
            <div style={s.themeCard}>{block.themeText.replace(/\[name\]/gi, (userName || 'Athlete').split(' ')[0])}</div>
          )}

          {block.circuitType && (
            <div style={s.circuitConfig}>
              {getCircuitConfigText(block)}
              {block.restBetweenRounds && (
                <span style={{ marginLeft: '12px', opacity: 0.8 }}>| Rest: {block.restBetweenRounds}</span>
              )}
            </div>
          )}

          {block.notes && <div style={s.notesCard}>{block.notes}</div>}

          {block.exercises?.map((exercise, exIndex) => {
            // Name-match first (survives block/exercise reordering between
            // weeks), fall back to same-index in the same-index block.
            const prevByName = findPrevExByName(previousWeekWorkout, exercise?.name);
            const prevByIndex = previousWeekBlock?.exercises?.[exIndex];
            const prev = prevByName || prevByIndex || null;
            return (
              <ExerciseCard
                key={exIndex}
                exercise={exercise}
                blockIndex={blockIndex}
                exIndex={exIndex}
                blockType={block.type}
                maxes={maxes}
                userName={userName}
                savedExerciseData={savedBlockData?.exercises?.[exIndex]}
                previousRecommendation={prev?.recommendation}
                previousExerciseData={prev}
                previousCardio={findAllPrevByName(previousWeekWorkout, exercise?.name)}
                trackingData={trackingData}
                onUpdateTracking={onUpdateTracking}
                sprintPBs={sprintPBs}
                onSaveSprintPB={onSaveSprintPB}
                onSaveSwap={onSaveSwap}
                onMarkComplete={onMarkComplete}
                onSetRecommendation={onSetRecommendation}
                prefillReps={prefillReps}
              />
            );
          })}

          <div style={s.clientNotesLabel}>Notes for this block:</div>
          <textarea
            id={`block-notes-${blockIndex}`}
            style={s.clientNotes}
            placeholder="Add your notes here..."
            value={trackingData?.[`block-notes-${blockIndex}`] || ''}
            onChange={(e) =>
              onUpdateTracking(blockIndex, null, null, `block-notes-${blockIndex}`, e.target.value)
            }
          />
        </div>
      )}
    </div>
  );
}
