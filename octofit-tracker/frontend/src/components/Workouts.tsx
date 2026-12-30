import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Suggestion = { title: string; reason: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getJson<{ suggestions: Suggestion[] }>('/api/workouts/suggestions/mona%40example.com')
      .then((data) => setSuggestions(data.suggestions))
      .catch(() => setError('Unable to load workout suggestions'));
  }, []);
  return <section><h2>Workout suggestions</h2>{error ? <p role="alert">{error}</p> : !suggestions ? <p role="status">Loading workout suggestions...</p> : suggestions.length === 0 ? <p>No workout suggestions yet.</p> : <ul>{suggestions.map((suggestion, index) => <li key={index}><strong>{suggestion.title}</strong>: {suggestion.reason}</li>)}</ul>}</section>;
}
