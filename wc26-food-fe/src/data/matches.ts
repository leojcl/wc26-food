export interface Team {
  name: string;
  code: string;
  score: number | null;
}

export interface Match {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  status: 'UPCOMING' | 'LIVE' | 'FINISHED';
  matchDate: string;
  venue: string;
  group: string;
}

export const seedMatches: Match[] = [
  {
    id: 'm1',
    homeTeam: { name: 'Mexico', code: 'MEX', score: null },
    awayTeam: { name: 'South Africa', code: 'RSA', score: null },
    status: 'UPCOMING',
    matchDate: '2026-06-11T19:00:00Z',
    venue: 'Mexico City Stadium',
    group: 'Group A',
  },
  {
    id: 'm2',
    homeTeam: { name: 'Canada', code: 'CAN', score: null },
    awayTeam: { name: 'Bosnia & Herzegovina', code: 'BIH', score: null },
    status: 'UPCOMING',
    matchDate: '2026-06-12T19:00:00Z',
    venue: 'Toronto Stadium',
    group: 'Group B',
  },
  {
    id: 'm3',
    homeTeam: { name: 'USA', code: 'USA', score: null },
    awayTeam: { name: 'Paraguay', code: 'PAR', score: null },
    status: 'UPCOMING',
    matchDate: '2026-06-12T21:00:00Z',
    venue: 'Los Angeles Stadium',
    group: 'Group D',
  },
  {
    id: 'm4',
    homeTeam: { name: 'Brazil', code: 'BRA', score: null },
    awayTeam: { name: 'Morocco', code: 'MAR', score: null },
    status: 'UPCOMING',
    matchDate: '2026-06-13T19:00:00Z',
    venue: 'New York New Jersey Stadium',
    group: 'Group C',
  },
  {
    id: 'm5',
    homeTeam: { name: 'Argentina', code: 'ARG', score: 2 },
    awayTeam: { name: 'Australia', code: 'AUS', score: 0 },
    status: 'FINISHED',
    matchDate: '2026-06-10T18:00:00Z',
    venue: 'Miami Stadium',
    group: 'Group F',
  },
  {
    id: 'm6',
    homeTeam: { name: 'France', code: 'FRA', score: 1 },
    awayTeam: { name: 'Japan', code: 'JPN', score: 1 },
    status: 'LIVE',
    matchDate: new Date().toISOString(),
    venue: 'Dallas Stadium',
    group: 'Group E',
  },
];
