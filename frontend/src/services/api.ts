const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export type PromiseRecord = {
  id: string;
  title: string;
  person: string | null;
  notes: string | null;
  due_date: string | null;
  status: 'open' | 'completed' | 'cancelled';
  created_at: string;
  completed_at: string | null;
};

export type ActivityRecord = {
  id: string;
  title: string;
  notes: string | null;
  occurred_on: string;
  recurrence_interval: number | null;
  recurrence_unit: string | null;
  recurrence_label: string | null;
  created_at: string;
};

export type CaptureInterpretation = {
  kind: 'promise' | 'activity';
  title: string;
  person: string | null;
  date: string | null;
  notes: string | null;
  recurrence_interval: number | null;
  recurrence_unit: 'day' | 'week' | 'month' | 'year' | null;
  recurrence_label: string | null;
  needs_clarification: boolean;
  clarification_question: string | null;
};

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `API error: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// PROMISES

export function getPromises() {
  return request<PromiseRecord[]>('/api/promises/');
}

export function createPromise(data: {
  title: string;
  person?: string | null;
  notes?: string | null;
  due_date?: string | null;
}) {
  return request<PromiseRecord>('/api/promises/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updatePromise(
  id: string,
  data: Partial<{
    title: string;
    person: string | null;
    notes: string | null;
    due_date: string | null;
    status: 'open' | 'completed' | 'cancelled';
  }>,
) {
  return request<PromiseRecord>(`/api/promises/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deletePromise(id: string) {
  return request<void>(`/api/promises/${id}`, {
    method: 'DELETE',
  });
}

// ACTIVITIES

export function getActivities() {
  return request<ActivityRecord[]>('/api/activities/');
}

export function createActivity(data: {
  title: string;
  notes?: string | null;
  occurred_on: string;
  recurrence_interval?: number | null;
  recurrence_unit?: string | null;
  recurrence_label?: string | null;
}) {
  return request<ActivityRecord>('/api/activities/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateActivity(
  id: string,
  data: Partial<{
    title: string;
    notes: string | null;
    occurred_on: string;
    recurrence_interval: number | null;
    recurrence_unit: string | null;
    recurrence_label: string | null;
  }>,
) {
  return request<ActivityRecord>(`/api/activities/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteActivity(id: string) {
  return request<void>(`/api/activities/${id}`, {
    method: 'DELETE',
  });
}

// AI CAPTURE

export function interpretCapture(
  rawText: string,
  today: string,
  timezone: string,
) {
  return request<CaptureInterpretation>('/api/capture/interpret', {
    method: 'POST',
    body: JSON.stringify({
      raw_text: rawText,
      today,
      timezone,
    }),
  });
}