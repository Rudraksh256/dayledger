import React, { useState } from 'react';
import { Trophy, Lock, History } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { computeLevelProgress, sumWeeklyXp } from '../../lib/xp';
import { XpBar } from '../../components/XpBar';
import { PixelMascot } from '../../components/ui/PixelMascot';

export const SquadPage: React.FC = () => {
  const { data, userId, setLeaderboardOptIn } = useStore();
  const [tab, setTab] = useState<'squad' | 'leaderboard' | 'history'>('squad');

  const myTotalXp = data.xpEvents.reduce((s, e) => s + e.xp_amount, 0);
  const myWeeklyXp = sumWeeklyXp(data.xpEvents);

  const allMembers = [
    {
      user_id: userId,
      display_name: `${data.settings.display_name} (You)`,
      total_xp: myTotalXp,
      weekly_xp: myWeeklyXp,
      leaderboard_opt_in: data.leaderboardOptIn,
      isSelf: true,
    },
    ...data.squadProfiles.map((p) => ({ ...p, isSelf: false })),
  ].sort((a, b) => b.total_xp - a.total_xp);

  const leaderboard = allMembers
    .filter((m) => m.leaderboard_opt_in)
    .sort((a, b) => b.weekly_xp - a.weekly_xp);

  return (
    <div className="space-y-6 pb-20 md:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Squad</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Public levels &amp; badges only. Nobody can see which habits, classes, or expenses earned your XP.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            <Trophy className="w-4 h-4" style={{ color: data.leaderboardOptIn ? 'var(--status-success-text)' : 'var(--text-muted)' }} />
            <span>Weekly Leaderboard</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={data.leaderboardOptIn}
            aria-label="Join Weekly Leaderboard"
            onClick={() => setLeaderboardOptIn(!data.leaderboardOptIn)}
            className="relative inline-flex h-7 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200 focus:outline-none"
            style={{
              backgroundColor: data.leaderboardOptIn ? 'var(--status-success-bg)' : 'var(--bg-app)',
              border: `1px solid ${data.leaderboardOptIn ? 'var(--status-success-border)' : 'var(--border-subtle)'}`,
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none h-5 w-5 rounded-full will-change-transform"
              style={{
                transform: data.leaderboardOptIn ? 'translateX(28px)' : 'translateX(0px)',
                transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease',
                backgroundColor: data.leaderboardOptIn ? 'var(--status-ok)' : 'var(--text-muted)',
              }}
            />
          </button>
          <span
            className="text-[11px] font-mono font-semibold w-8"
            style={{ color: data.leaderboardOptIn ? 'var(--status-success-text)' : 'var(--text-muted)' }}
          >
            {data.leaderboardOptIn ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2">
        {(
          [
            ['squad', `All Members (${allMembers.length})`],
            ['leaderboard', `Weekly Leaderboard (${leaderboard.length})`],
            ['history', 'My XP History (Private)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className="px-3.5 py-2 rounded-full text-xs font-medium shrink-0 transition-colors"
            style={{
              backgroundColor: tab === id ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
              color: tab === id ? 'var(--pill-active-text)' : 'var(--pill-text)',
              border: `1px solid ${tab === id ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'squad' && (
        <div className="space-y-3">
          {allMembers.map((m) => {
            const p = computeLevelProgress(m.total_xp, data.xpLevels);
            return (
              <div key={m.user_id} className="card p-4 flex items-center gap-4">
                <PixelMascot
                  size={40}
                  variant={m.isSelf ? 'shield' : p.level >= 5 ? 'spark' : 'ledger'}
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-sm truncate">{m.display_name}</div>
                    <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      Total: {m.total_xp.toLocaleString()} XP
                    </span>
                  </div>
                  <XpBar totalXp={m.total_xp} levels={data.xpLevels} compact />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="card divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {leaderboard.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No one has joined the weekly leaderboard yet.
            </div>
          ) : (
            leaderboard.map((m, i) => {
              const p = computeLevelProgress(m.total_xp, data.xpLevels);
              return (
                <div key={m.user_id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      #{i + 1}
                    </span>
                    <PixelMascot size={34} variant={m.isSelf ? 'shield' : 'ledger'} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{m.display_name}</div>
                      <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        Lv {p.level} · {p.title}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-sm font-semibold" style={{ color: 'var(--status-ok)' }}>
                      +{m.weekly_xp} XP
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>this week</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          <div
            className="rounded-xl p-3 flex items-center gap-2 text-xs"
            style={{
              backgroundColor: 'var(--status-success-bg)',
              color: 'var(--status-success-text)',
              border: '1px solid var(--status-success-border)',
            }}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>XP history is strictly private to your account. Split actions never award or remove XP.</span>
          </div>
          <div className="card divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.xpEvents.length === 0 ? (
              <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                No XP earned yet. Complete a habit, attend a class, or log a personal expense today.
              </div>
            ) : (
              data.xpEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <History className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{ev.reason}</div>
                      <div className="font-mono text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {ev.event_date} · {ev.action_type}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums shrink-0" style={{ color: 'var(--status-ok)' }}>
                    +{ev.xp_amount} XP
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
