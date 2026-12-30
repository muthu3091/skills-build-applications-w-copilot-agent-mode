import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = { name: string; members?: string[] };

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => setTeams(data.teams))
      .catch(() => setError('Unable to load teams'));
  }, []);
  return <section><h2>Teams</h2>{error ? <p role="alert">{error}</p> : !teams ? <p role="status">Loading teams...</p> : teams.length === 0 ? <p>No teams yet.</p> : <ul>{teams.map((team, index) => <li key={index}>{team.name}{team.members?.length ? ` (${team.members.length} members)` : ''}</li>)}</ul>}</section>;
}
