/**
 * Talks to the Google Apps Script backend.
 *
 * Everything here fails soft. The game must stay playable in a classroom with
 * no internet, so a dead network means no telemetry and an empty question
 * bank -- never a broken game.
 */

export const API_URL =
  'https://script.google.com/macros/s/AKfycby6pHxNg1GMzNDDTYPqXloKVW2522tq7ftPEn-4ycheey4ZR82kv31aZOlz7qsiM8BI/exec';

export const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang',
  'Perak', 'Perlis', 'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor',
  'Terengganu', 'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya'
] as const;

export type MalaysianState = typeof MALAYSIAN_STATES[number];

const STATE_KEY = 'laserwar.state';

export const getSavedState = (): string => {
  try { return localStorage.getItem(STATE_KEY) || ''; } catch { return ''; }
};

export const saveState = (state: string) => {
  try { localStorage.setItem(STATE_KEY, state); } catch { /* private mode */ }
};

export interface PlayRecord {
  state: string;
  difficulty: string;
  result: 'WIN' | 'LOSE';
  rounds: number;
  score: number;
}

/**
 * Records a finished match.
 *
 * Sent as text/plain deliberately. Apps Script does not answer CORS preflight
 * requests, and application/json would trigger one; keeping this a "simple"
 * request avoids the preflight entirely, and the backend parses the JSON body
 * itself.
 *
 * Fire and forget: nothing waits on the result, so a slow or blocked network
 * never stalls the end-of-match screen.
 */
export const recordPlay = (record: PlayRecord): void => {
  try {
    void fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(record),
      keepalive: true
    }).catch(() => { /* offline is fine */ });
  } catch {
    /* offline is fine */
  }
};

export interface Question {
  id: string;
  title: string;
  category: string;
  url: string;
  type: string;
  uploadedAt: string;
}

export const fetchQuestions = async (): Promise<Question[]> => {
  try {
    const res = await fetch(`${API_URL}?action=questions`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.questions) ? data.questions : [];
  } catch {
    return [];
  }
};
