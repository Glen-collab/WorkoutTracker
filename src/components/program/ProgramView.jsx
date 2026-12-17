import React, { useState, useMemo, useEffect } from 'react';
import HelpTip from '../common/HelpTip';
import { markOnboarding } from '../../hooks/useTrackerAPI';
import ProgramHeader from './ProgramHeader';
import BlockCard from './BlockCard';
import DailyTonnage from './DailyTonnage';
import { workoutStats } from '../../rules/metrics';
import WeeklyStatsCard from './WeeklyStatsCard';
import ChallengeCard from './ChallengeCard';
import ScratchPadCard from './ScratchPadCard';
import BodyweightChart from './BodyweightChart';
import { getVisibleDays } from '../../utils/visibleDays';

// ── First-Time Walkthrough ──
function WelcomeWalkthrough({ userName, onDismiss }) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      icon: '\uD83D\uDC4B',
      title: `Welcome${userName ? ', ' + userName : ''}!`,
      text: "This is your personal workout tracker. Your trainer has built a program specifically for you — let's walk through how it works.",
    },
    {
      icon: '\uD83D\uDCCB',
      title: 'Your Workout Is Ready',
      text: "Each day has blocks of exercises laid out for you. Tap any block to expand it and see the exercises, sets, reps, and coaching videos inside.",
    },
    {
      icon: '\u2705',
      title: 'Track As You Go',
      text: "Enter your actual weights and reps as you work out. When you finish an exercise, hit the checkmark to mark it complete. Your volume and calories update in real time.",
    },
    {
      icon: '\uD83D\uDCC8',
      title: 'Arrows = Next Week\'s Plan',
      text: "After each exercise you'll see \u2B06\uFE0F \u27A1\uFE0F \u2B07\uFE0F arrows. These tell your trainer how the weight felt — tap up if it was easy, down if it was tough, or sideways if it was just right.",
    },
    {
      icon: '\uD83C\uDFAC',
      title: 'Exercise Videos',
      text: "Not sure how to do an exercise? Tap the video icon next to any exercise name to watch a coaching demo. There are 950+ videos in the library.",
    },
    {
      icon: '\uD83D\uDCAA',
      title: "You're All Set!",
      text: "Take your time, focus on form, and don't worry about being perfect. Your trainer is tracking your progress and will adjust your program as you go. Let's get to work.",
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
    }}>
      <div style={{
        background: '#fff', borderRadius: '16px', maxWidth: '380px', width: '100%',
        padding: '32px 24px', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
      }}>
        <div style={{ fontSize: '48px', marginBottom: '12px' }}>{current.icon}</div>
        <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#1a1a2e', margin: '0 0 10px' }}>{current.title}</h2>
        <p style={{ fontSize: '14px', color: '#555', lineHeight: '1.6', margin: '0 0 24px' }}>{current.text}</p>

        {/* Progress dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '20px' }}>
          {steps.map((_, i) => (
            <div key={i} style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: i === step ? '#667eea' : '#ddd',
              transition: 'background 0.2s',
            }} />
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              style={{
                padding: '12px 24px', border: '2px solid #e0e0e0', borderRadius: '10px',
                background: '#fff', color: '#666', fontSize: '15px', fontWeight: '600', cursor: 'pointer',
              }}
            >Back</button>
          )}
          <button
            onClick={() => isLast ? onDismiss() : setStep(step + 1)}
            style={{
              padding: '12px 32px', border: 'none', borderRadius: '10px',
              background: isLast ? 'linear-gradient(135deg, #4caf50, #2e7d32)' : 'linear-gradient(135deg, #667eea, #764ba2)',
              color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer',
            }}
          >{isLast ? "Let's Go!" : 'Next'}</button>
        </div>

        {!isLast && (
          <button
            onClick={onDismiss}
            style={{ background: 'none', border: 'none', color: '#999', fontSize: '12px', cursor: 'pointer', marginTop: '12px' }}
          >Skip walkthrough</button>
        )}
      </div>
    </div>
  );
}

const s = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    padding: '16px',
    boxSizing: 'border-box',
  },
  content: {
    maxWidth: '600px',
    margin: '0 auto',
  },
  savedMsg: {
    background: '#e3f2fd',
    border: '1px solid #90caf9',
    borderRadius: '10px',
    padding: '12px 16px',
    marginBottom: '14px',
    fontSize: '14px',
    color: '#1565c0',
    textAlign: 'center',
  },
  actionBar: {
    marginTop: '20px',
    paddingBottom: '30px',
  },
  logBtn: {
    width: '100%',
    padding: '16px',
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    color: '#fff',
    border: 'none',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: '700',
    cursor: 'pointer',
    marginBottom: '10px',
  },
  logoutBtn: {
    width: '100%',
    padding: '12px',
    background: '#9e9e9e',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
};

export default function ProgramView({
  program,
  user,
  userName,
  userEmail,
  currentWeek,
  currentDay,
  daysPerWeek,
  hiddenDays = [],
  totalWeeks,
  maxes,
  savedWorkout,
  previousWeekWorkout,
  isCustomWorkout,
  customReason,
  recommendations,
  onNavigate,
  onNavigateToDay,
  onSetRecommendation,
  isFirstDay,
  isLastDay,
  onLogWorkout,
  onLogout,
  trackingData,
  onUpdateTracking,
  sprintPBs,
  onSaveSprintPB,
  onSaveSwap,
  onSendSummary,
  profile,
  onUpdateProfile,
  onSaveStats,
  accessCode,
  getWeeklyStats,
  getSessionNotes,
  getBodyweightHistory,
  travelMode,
  travelEquipment,
  travelDay,
  travelTotalDays,
  onExitTravelMode,
  todayWeight,
  onChangeTodayWeight,
  isOneOnOne,
  groupMembers,
}) {
  const blocks = program?.blocks || [];
  const [showProfileEdit, setShowProfileEdit] = useState(false);

  // First-time walkthrough — once per PERSON, not once per program.
  //
  // This key used to include the access code, so every program was a fresh
  // "first time" and a coach six months in still got the full tour each time he
  // scanned a different gym TV. Same fault as the access-screen welcome; this
  // one just lives on the program screen and was missed when that was fixed.
  //
  // `gwt_welcome_seen` is the shared "this person has been onboarded" flag,
  // seeded from their SERVER record on every program load — so a new device or
  // a new program skips it too. Replayable any time from the "?" in the header.
  const walkthroughKey = `gwt_walkthrough_${userEmail}`;
  const [showWalkthrough, setShowWalkthrough] = useState(() => {
    try {
      if (localStorage.getItem('gwt_welcome_seen')) return false;
      return !localStorage.getItem(walkthroughKey);
    } catch { return false; }
  });
  const dismissWalkthrough = () => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem(walkthroughKey, 'true');
      localStorage.setItem('gwt_welcome_seen', 'true');
    } catch { /* private mode */ }
    markOnboarding(userEmail, 'welcome');
  };
  const [tempFeet, setTempFeet] = useState('');
  const [tempInches, setTempInches] = useState('');
  const [tempWeight, setTempWeight] = useState('');
  const [tempAge, setTempAge] = useState('');
  const [tempBench, setTempBench] = useState('');
  const [tempSquat, setTempSquat] = useState('');
  const [tempDeadlift, setTempDeadlift] = useState('');
  const [tempClean, setTempClean] = useState('');

  const heightTotal = profile?.height || 0;
  const displayFeet = heightTotal ? Math.floor(heightTotal / 12) : '';
  const displayInches = heightTotal ? heightTotal % 12 : '';

  // Calculate live stats for current session (to update weekly card in real-time)
  const liveStats = useMemo(
    () => workoutStats({ blocks, tracking: trackingData, maxes, profile }),
    [blocks, maxes, trackingData, profile],
  );

  return (
    <div style={s.container}>
      {showWalkthrough && (
        <WelcomeWalkthrough userName={userName} onDismiss={dismissWalkthrough} />
      )}
      <div style={s.content}>
        {travelMode && (
          <div style={{
            background: 'linear-gradient(135deg, #f97316, #ea580c)',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: '15px' }}>
                Travel Mode — {travelEquipment === 'hotel_gym' ? 'Hotel Gym' : 'Bodyweight'} Day {travelDay} of {travelTotalDays}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '12px', marginTop: '2px' }}>
                This won't affect your normal program position
              </div>
            </div>
            <button
              onClick={onExitTravelMode}
              style={{
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.4)',
                color: '#fff',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Exit Travel Mode
            </button>
          </div>
        )}

        <ProgramHeader
          onShowWalkthrough={() => setShowWalkthrough(true)}
          program={program}
          user={user}
          userName={userName}
          userEmail={userEmail}
          currentWeek={travelMode ? 1 : currentWeek}
          currentDay={travelMode ? travelDay : currentDay}
          daysPerWeek={travelMode ? travelTotalDays : daysPerWeek}
          hiddenDays={travelMode ? [] : hiddenDays}
          totalWeeks={travelMode ? 1 : totalWeeks}
          onNavigate={onNavigate}
          onNavigateToDay={onNavigateToDay}
          isFirstDay={travelMode ? travelDay <= 1 : isFirstDay}
          isLastDay={travelMode ? travelDay >= travelTotalDays : isLastDay}
          isCustomWorkout={isCustomWorkout}
          customReason={customReason}
          maxes={maxes}
          groupMembers={groupMembers}
        />

        {isOneOnOne && !travelMode && (
          <ScratchPadCard
            accessCode={accessCode}
            programName={program?.name}
            currentWeek={currentWeek}
            currentDay={currentDay}
            totalWeeks={totalWeeks}
            clientName={userName}
            userEmail={userEmail}
            getSessionNotes={getSessionNotes}
            onSendSummary={onSendSummary}
          />
        )}

        {isOneOnOne && !travelMode && getBodyweightHistory && (
          <BodyweightChart
            accessCode={accessCode}
            userEmail={userEmail}
            getBodyweightHistory={getBodyweightHistory}
            liveWeight={todayWeight}
            refreshKey={savedWorkout ? 'saved' : 'fresh'}
          />
        )}

        {savedWorkout && (
          <div style={s.savedMsg}>
            {'\uD83D\uDCCA'} Viewing previously logged workout from{' '}
            {savedWorkout.date || 'unknown date'}
          </div>
        )}

        {onChangeTodayWeight && (
          <div style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: '12px',
            padding: '10px 14px',
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: '#fff',
          }}>
            <span style={{ fontSize: '18px' }}>{'\u2696\uFE0F'}</span>
            <label style={{ flex: 1, fontSize: '13px', opacity: 0.85 }}>
              {savedWorkout ? 'Bodyweight (lbs)' : "Today's weight (optional)"}
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="50"
              max="700"
              placeholder="lbs"
              value={todayWeight || ''}
              onChange={(e) => onChangeTodayWeight(e.target.value)}
              style={{
                width: '80px',
                padding: '6px 8px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.25)',
                background: 'rgba(0,0,0,0.25)',
                color: '#fff',
                fontSize: '14px',
                fontWeight: 600,
                textAlign: 'right',
                outline: 'none',
              }}
            />
            <span style={{ fontSize: '12px', opacity: 0.6 }}>lbs</span>
          </div>
        )}

        {blocks.map((block, blockIndex) => (
          <BlockCard
            key={`${currentWeek}-${currentDay}-${blockIndex}`}
            block={block}
            blockIndex={blockIndex}
            maxes={maxes}
            userName={userName}
            savedBlockData={savedWorkout?.data?.blocks?.[blockIndex]}
            previousWeekBlock={previousWeekWorkout?.data?.blocks?.[blockIndex]}
            previousWeekWorkout={previousWeekWorkout}
            trackingData={trackingData}
            onUpdateTracking={onUpdateTracking}
            sprintPBs={sprintPBs}
            onSaveSprintPB={onSaveSprintPB}
            onSaveSwap={onSaveSwap}
            onMarkComplete={() => {}}
            onSetRecommendation={onSetRecommendation}
            recommendations={recommendations}
            prefillReps={isOneOnOne}
          />
        ))}

        <DailyTonnage blocks={blocks} maxes={maxes} trackingData={trackingData} userWeight={profile?.weight || 0} userGender={profile?.gender} />

        {/* Profile Widget */}
        <div style={{ marginTop: '12px', textAlign: 'center' }}>
          <span
            style={{ fontSize: '13px', color: '#fff', opacity: 0.7, cursor: 'pointer', textDecoration: 'underline' }}
            onClick={() => {
              setShowProfileEdit(!showProfileEdit);
              setTempFeet(displayFeet);
              setTempInches(displayInches);
              setTempWeight(profile?.weight || '');
              setTempAge(profile?.age || '');
              setTempBench(maxes?.bench || '');
              setTempSquat(maxes?.squat || '');
              setTempDeadlift(maxes?.deadlift || '');
              setTempClean(maxes?.clean || '');
            }}
          >
            {profile?.weight || heightTotal || profile?.gender || maxes?.bench || maxes?.squat || maxes?.deadlift || maxes?.clean
              ? [
                  profile?.gender === 'M' ? 'Male' : profile?.gender === 'F' ? 'Female' : null,
                  heightTotal ? `${displayFeet}'${displayInches}"` : null,
                  profile?.weight ? `${profile.weight} lbs` : null,
                  profile?.age ? `Age ${profile.age}` : null,
                ].filter(Boolean).join(' | ') || 'Edit stats & 1RM maxes'
              : 'Set your stats & 1RM maxes'}
          </span>
          <HelpTip text="Optional. Body stats (height/weight/age) sharpen your calorie estimates; 1RM maxes are the most weight you can lift once on a move and help scale percentage workouts. Don't know them? Skip it — your trainer fills these in." />
          {showProfileEdit && (
            <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '12px', marginTop: '8px', maxWidth: '280px', margin: '8px auto 0' }}>
              {/* Gender display (read-only, set in registration) */}
              {profile?.gender && (
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', justifyContent: 'center' }}>
                  <div style={{
                    flex: 1, padding: '8px', borderRadius: '8px', fontSize: '14px', fontWeight: '600', textAlign: 'center',
                    background: profile.gender === 'M' ? '#667eea' : 'rgba(255,255,255,0.2)',
                    color: profile.gender === 'M' ? '#fff' : 'rgba(255,255,255,0.5)',
                  }}>Male</div>
                  <div style={{
                    flex: 1, padding: '8px', borderRadius: '8px', fontSize: '14px', fontWeight: '600', textAlign: 'center',
                    background: profile.gender === 'F' ? '#667eea' : 'rgba(255,255,255,0.2)',
                    color: profile.gender === 'F' ? '#fff' : 'rgba(255,255,255,0.5)',
                  }}>Female</div>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                <input type="number" placeholder="Ft" value={tempFeet} onChange={(e) => setTempFeet(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" placeholder="In" value={tempInches} onChange={(e) => setTempInches(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" placeholder="Lbs" value={tempWeight} onChange={(e) => setTempWeight(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" placeholder="Age" value={tempAge} onChange={(e) => setTempAge(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
              </div>

              {/* 1RM maxes — editing these recalculates prescribed weights instantly */}
              <div style={{ fontSize: '12px', fontWeight: '600', color: 'rgba(255,255,255,0.85)', textAlign: 'left', margin: '4px 2px 6px' }}>
                1RM Maxes (lbs) — updates your weights live
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                <input type="number" inputMode="numeric" placeholder="Bench" value={tempBench} onChange={(e) => setTempBench(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" inputMode="numeric" placeholder="Squat" value={tempSquat} onChange={(e) => setTempSquat(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" inputMode="numeric" placeholder="Deadlift" value={tempDeadlift} onChange={(e) => setTempDeadlift(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
                <input type="number" inputMode="numeric" placeholder="Clean" value={tempClean} onChange={(e) => setTempClean(e.target.value)}
                  style={{ padding: '8px', borderRadius: '8px', border: 'none', fontSize: '14px', textAlign: 'center', width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
              </div>
              <button
                onClick={() => {
                  const newProfile = {
                    gender: profile?.gender || '',
                    height: (tempFeet || tempInches) ? (Number(tempFeet || 0) * 12 + Number(tempInches || 0)) : profile?.height || '',
                    weight: tempWeight ? Number(tempWeight) : profile?.weight || '',
                    age: tempAge ? Number(tempAge) : profile?.age || '',
                  };
                  const newMaxes = {
                    bench: tempBench !== '' ? Number(tempBench) : (maxes?.bench || 0),
                    squat: tempSquat !== '' ? Number(tempSquat) : (maxes?.squat || 0),
                    deadlift: tempDeadlift !== '' ? Number(tempDeadlift) : (maxes?.deadlift || 0),
                    clean: tempClean !== '' ? Number(tempClean) : (maxes?.clean || 0),
                  };
                  // Only the boxes changed here are sent: numbers merely shown are never
                  // written back onto this person's record (Glen, 2026-12-17).
                  const differs = (a, b) => Number(a || 0) !== Number(b || 0);
                  const changed = {
                    height: differs(newProfile.height, profile?.height), weight: differs(newProfile.weight, profile?.weight),
                    age: differs(newProfile.age, profile?.age),
                    bench: differs(newMaxes.bench, maxes?.bench), squat: differs(newMaxes.squat, maxes?.squat),
                    deadlift: differs(newMaxes.deadlift, maxes?.deadlift), clean: differs(newMaxes.clean, maxes?.clean),
                  };
                  if (onSaveStats) onSaveStats(newProfile, newMaxes, changed);
                  else if (onUpdateProfile) onUpdateProfile(newProfile);
                  setShowProfileEdit(false);
                }}
                style={{ padding: '8px 24px', borderRadius: '8px', border: 'none', background: '#fff', color: '#764ba2', fontWeight: '600', fontSize: '13px', cursor: 'pointer' }}
              >
                Save
              </button>
            </div>
          )}
        </div>

        <WeeklyStatsCard
          accessCode={accessCode}
          userEmail={userEmail}
          currentWeek={currentWeek}
          daysPerWeek={travelMode ? daysPerWeek : getVisibleDays(daysPerWeek, hiddenDays).length}
          totalWeeks={totalWeeks}
          getWeeklyStats={getWeeklyStats}
          // A day that's already logged is in the week's totals. Don't add it twice.
          liveStats={savedWorkout ? null : liveStats}
          allWorkouts={program?.allWorkouts}
          maxes={maxes}
          userWeight={profile?.weight || 0}
          userGender={profile?.gender || ''}
        />

        <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '12px', padding: '14px 16px', marginTop: '16px', color: '#fff' }}>
          <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '10px' }}>How hard was it? <span style={{ fontWeight: 400, opacity: 0.8 }}>1 is very easy, 10 is all you had</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
              const on = String(trackingData?.['session-end-null-effort'] || '') === String(n);
              return (
                <button key={n} type="button" aria-pressed={on} onClick={() => onUpdateTracking('session', 'end', null, 'effort', on ? '' : String(n))}
                  style={{ minHeight: '44px', borderRadius: '8px', border: 'none', fontSize: '16px', fontWeight: 700, cursor: 'pointer', background: on ? '#fff' : 'rgba(255,255,255,0.18)', color: on ? '#764ba2' : '#fff' }}>{n}</button>
              );
            })}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '12px', fontSize: '15px', fontWeight: 700 }}>
            How many minutes did it take?
            <input type="number" inputMode="numeric" value={trackingData?.['session-end-null-minutes'] || ''} onChange={(e) => onUpdateTracking('session', 'end', null, 'minutes', e.target.value)}
              style={{ width: '80px', minHeight: '44px', boxSizing: 'border-box', padding: '8px', borderRadius: '8px', border: 'none', fontSize: '16px', textAlign: 'center' }} />
          </label>
        </div>

        <div style={s.actionBar}>
          <button style={s.logBtn} onClick={onLogWorkout}>
            {'\uD83D\uDCDD'} Log Workout
          </button>
          <button style={s.logoutBtn} onClick={onLogout}>
            {'\uD83C\uDFE0'} Logout
          </button>
        </div>

        <ChallengeCard userEmail={userEmail} />
      </div>
    </div>
  );
}
