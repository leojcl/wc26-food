'use client';

import { MapPin, Clock } from 'lucide-react';
import StatusBadge from './StatusBadge';
import type { Match } from '@/src/data/matches';

const FLAG_EMOJI: Record<string, string> = {
  MEX: '🇲🇽', RSA: '🇿🇦', CAN: '🇨🇦', BIH: '🇧🇦', USA: '🇺🇸', PAR: '🇵🇾',
  BRA: '🇧🇷', MAR: '🇲🇦', ARG: '🇦🇷', AUS: '🇦🇺', FRA: '🇫🇷', JPN: '🇯🇵',
  GER: '🇩🇪', ENG: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', ESP: '🇪🇸', POR: '🇵🇹', NED: '🇳🇱', ITA: '🇮🇹',
  KOR: '🇰🇷', SEN: '🇸🇳', URU: '🇺🇾', COL: '🇨🇴', CRC: '🇨🇷', WAL: '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
};

function TeamFlag({ code }: { code: string }) {
  const flag = FLAG_EMOJI[code];
  if (flag) {
    return <span className="text-3xl leading-none">{flag}</span>;
  }
  return (
    <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-gray-400">
      {code}
    </div>
  );
}

function formatMatchTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

interface MatchCardProps {
  match: Match;
}

export default function MatchCard({ match }: MatchCardProps) {
  const { homeTeam, awayTeam, status, matchDate, venue, group } = match;
  const isLive = status === 'LIVE';
  const isFinished = status === 'FINISHED';

  return (
    <div
      className={`relative rounded-2xl border overflow-hidden transition-all ${
        isLive
          ? 'bg-gradient-to-br from-red-950/60 via-gray-900 to-gray-900 border-red-500/30 shadow-lg shadow-red-500/10'
          : 'bg-white/[0.03] border-white/10 hover:border-white/20 hover:bg-white/[0.05]'
      }`}
    >
      {/* Group & Status bar */}
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          {group}
        </span>
        <StatusBadge status={status} />
      </div>

      {/* Teams & Score */}
      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          {/* Home Team */}
          <div className="flex-1 flex items-center gap-3 min-w-0">
            <TeamFlag code={homeTeam.code} />
            <div className="min-w-0">
              <p className="font-bold text-sm text-white truncate">{homeTeam.name}</p>
              <p className="text-[11px] text-gray-500 font-medium">{homeTeam.code}</p>
            </div>
          </div>

          {/* Score / Time */}
          <div className="shrink-0 text-center px-3">
            {isFinished || isLive ? (
              <div className="flex items-center gap-2">
                <span className={`text-2xl font-black tabular-nums ${isLive ? 'text-white' : 'text-gray-300'}`}>
                  {homeTeam.score ?? 0}
                </span>
                <span className="text-gray-600 text-lg font-bold">:</span>
                <span className={`text-2xl font-black tabular-nums ${isLive ? 'text-white' : 'text-gray-300'}`}>
                  {awayTeam.score ?? 0}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <span className="text-lg font-bold text-teal-400 tabular-nums">
                  {formatMatchTime(matchDate)}
                </span>
              </div>
            )}
          </div>

          {/* Away Team */}
          <div className="flex-1 flex items-center gap-3 min-w-0 justify-end">
            <div className="min-w-0 text-right">
              <p className="font-bold text-sm text-white truncate">{awayTeam.name}</p>
              <p className="text-[11px] text-gray-500 font-medium">{awayTeam.code}</p>
            </div>
            <TeamFlag code={awayTeam.code} />
          </div>
        </div>
      </div>

      {/* Venue & Time footer */}
      <div className="px-4 pb-3 flex items-center gap-3 text-[11px] text-gray-500">
        <div className="flex items-center gap-1">
          <MapPin size={10} />
          <span className="truncate">{venue}</span>
        </div>
        {!isFinished && !isLive && (
          <div className="flex items-center gap-1 ml-auto shrink-0">
            <Clock size={10} />
            <span>
              {new Date(matchDate).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
              })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
