// Demo mode (EXPO_PUBLIC_DEMO=1): the app runs on made-up sample data held in the browser, with no
// real Supabase project behind it, so the clinic can show every screen without signing in.
// Nothing here is real patient data, and nothing is saved beyond the open page.

import { SEED_FORMS } from '@chester/shared';

export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
export const DEMO_URL = 'https://demo-mindwell.supabase.co';
export const DEMO_KEY = 'demo';

export type DemoRole = 'patient' | 'practitioner';

// Kept in memory: the demo may run where browser storage is blocked (a sandboxed preview).
let role: DemoRole = 'patient';

export const demoRole = () => role;

/** Flips the demo to the other view. The caller then signs in again, which the stand-in API answers as that person. */
export function setDemoRole(next: DemoRole) {
  role = next;
}

/** Session storage for the Supabase client in the demo, held in memory. */
const memory = new Map<string, string>();
export const demoStorage = {
  getItem: async (k: string) => memory.get(k) ?? null,
  setItem: async (k: string, v: string) => void memory.set(k, v),
  removeItem: async (k: string) => void memory.delete(k),
};

const PATIENT = '11111111-1111-4111-8111-111111111111';
const DR_SARA = '22222222-2222-4222-8222-222222222222';
const DR_OMAR = '33333333-3333-4333-8333-333333333333';
const DR_LINA = '44444444-4444-4444-8444-444444444444';
const SESSION_KEY = 'sb-demo-mindwell-auth-token';

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

function user(role: DemoRole) {
  const id = role === 'patient' ? PATIENT : DR_SARA;
  const email = role === 'patient' ? 'ahmed@demo.mindwell' : 'sara@demo.mindwell';
  return {
    id,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: day(-60, 9),
  };
}

function session(role: DemoRole) {
  const u = user(role);
  const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', exp, email: u.email })}.demo`;
  return {
    access_token: jwt,
    refresh_token: 'demo',
    token_type: 'bearer',
    expires_in: 30 * 86400,
    expires_at: exp,
    user: u,
  };
}

/** Signs the demo in before the Supabase client starts, so the app opens straight past the login page. */
export function startDemo() {
  memory.set(SESSION_KEY, JSON.stringify(session(role)));
}

function day(offset: number, hour: number, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}
const isoDay = (offset: number) => day(offset, 12).slice(0, 10);

// ---------------------------------------------------------------------------
// Sample data

const evenings = Object.fromEntries(['0', '1', '2', '3', '4'].map((d) => [d, [{ start: '16:00', end: '22:00' }]]));
const practitioner = (id: string, name: string, services: string[], title: string, bio: string, fee: number) => ({
  id,
  display_name: name,
  display_name_ar: null,
  services,
  title,
  title_ar: null,
  bio,
  bio_ar: null,
  photo_url: null,
  languages: ['en', 'ar'],
  session_minutes: 50,
  time_zone: 'Asia/Riyadh',
  weekly_hours: evenings,
  blocked_ranges: [],
  extra_days: [],
  active: true,
  session_fee: fee,
});

const names = ['Ahmed Al-Qahtani', 'Noura Saleh', 'Faisal Al-Otaibi', 'Reem Hassan', 'Khalid Omar', 'Maha Al-Dosari'];
const patientIds = [PATIENT, ...names.slice(1).map((_, i) => `5555555${i}-5555-4555-8555-555555555555`)];

function buildRows(): Record<string, Record<string, unknown>[]> {
  let n = 0;
  const appt = (
    pi: number,
    offset: number,
    hour: number,
    status: string,
    doctor = DR_SARA,
    doctorName = 'Dr Sara Al-Harbi',
  ) => ({
    id: `a${n++}`,
    patient_id: patientIds[pi],
    patient_name: names[pi],
    practitioner_id: doctor,
    practitioner_name: doctorName,
    start_at: day(offset, hour),
    end_at: day(offset, hour, 50),
    mode: 'video',
    service: pi % 3 === 1 ? 'family' : 'individual',
    status,
    meeting_url: null,
    cancel_reason: null,
    created_at: day(-30, 9),
    fee: 350,
  });
  const appointments = [
    appt(1, 0, 16, 'completed'),
    appt(2, 0, 18, 'scheduled'),
    appt(3, 0, 19, 'scheduled'),
    appt(0, 1, 17, 'scheduled'),
    appt(4, 1, 19, 'scheduled'),
    appt(5, 3, 17, 'scheduled'),
    appt(2, 6, 18, 'scheduled'),
    ...Array.from({ length: 14 }, (_, i) => appt(i % 6, -(i + 1), 17, i % 7 === 3 ? 'no_show' : 'completed')),
    ...Array.from({ length: 10 }, (_, i) => appt(i % 6, -(i + 32), 18, 'completed')),
  ];
  const phq9 = SEED_FORMS.phq9;
  return {
    profiles: [
      {
        id: PATIENT,
        role: 'patient',
        display_name: names[0],
        email: 'ahmed@demo.mindwell',
        locale: 'en',
        photo_url: null,
        created_at: day(-60, 9),
      },
      {
        id: DR_SARA,
        role: 'admin',
        display_name: 'Dr Sara Al-Harbi',
        email: 'sara@demo.mindwell',
        locale: 'en',
        photo_url: null,
        created_at: day(-90, 9),
      },
    ],
    practitioners: [
      practitioner(
        DR_SARA,
        'Dr Sara Al-Harbi',
        ['individual', 'family'],
        'Senior Family Therapist',
        'Anxiety, low mood and family relationships.',
        350,
      ),
      practitioner(
        DR_OMAR,
        'Dr Omar Khalid',
        ['individual', 'couples'],
        'Couples Therapist',
        'CBT for anxiety and stress, and couples counselling.',
        300,
      ),
      practitioner(
        DR_LINA,
        'Dr Lina Haddad',
        ['child', 'family'],
        'Child & Family Counsellor',
        'Children, teenagers and their families; grief and life changes.',
        300,
      ),
    ],
    patients: names.map((name, i) => ({
      id: patientIds[i],
      display_name: name,
      email: '',
      phone: null,
      date_of_birth: null,
      primary_practitioner_id: DR_SARA,
      status: i === 5 ? 'on_hold' : 'active',
      completed_sessions: 3 + i * 2,
      last_session_at: day(-i - 2, 17),
      created_at: day(-60, 9),
    })),
    care_team: patientIds.map((id) => ({ patient_id: id, practitioner_id: DR_SARA, added_at: day(-60, 9) })),
    appointments,
    notes: [
      {
        id: 'n1',
        patient_id: PATIENT,
        author_id: DR_SARA,
        author_name: 'Dr Sara Al-Harbi',
        body: 'Sleep has improved since starting the evening routine. Practise the breathing exercise before the next session.',
        appointment_id: null,
        created_at: day(-7, 18),
        updated_at: null,
      },
    ],
    tasks: [
      {
        id: 't1',
        patient_id: PATIENT,
        author_id: DR_SARA,
        title: 'Send GAD-7 before next session',
        done: false,
        due_date: isoDay(1),
        created_at: day(-2, 9),
      },
    ],
    conversations: [
      {
        id: 'c1',
        patient_id: PATIENT,
        practitioner_id: DR_SARA,
        last_message: 'Please fill in the PHQ-9 check-in before our session.',
        last_message_at: day(0, 9),
        last_sender_id: DR_SARA,
      },
    ],
    messages: [
      {
        id: 'm1',
        conversation_id: 'c1',
        sender_id: DR_SARA,
        text: 'Hello Ahmed, looking forward to our session tomorrow.',
        template_id: null,
        assessment_assignment_id: null,
        created_at: day(0, 7),
        read_at: null,
      },
      {
        id: 'm2',
        conversation_id: 'c1',
        sender_id: PATIENT,
        text: 'Thank you, see you then.',
        template_id: null,
        assessment_assignment_id: null,
        created_at: day(0, 8),
        read_at: null,
      },
      {
        id: 'm3',
        conversation_id: 'c1',
        sender_id: DR_SARA,
        text: 'Please fill in the PHQ-9 check-in before our session.',
        template_id: null,
        assessment_assignment_id: 'as1',
        created_at: day(0, 9),
        read_at: null,
      },
    ],
    assessment_forms: Object.values(SEED_FORMS) as unknown as Record<string, unknown>[],
    assessment_assignments: [
      {
        id: 'as1',
        patient_id: PATIENT,
        patient_name: names[0],
        practitioner_id: DR_SARA,
        form_id: 'phq9',
        form_code: phq9.code,
        form_title: phq9.title,
        status: 'sent',
        answers: null,
        sent_at: day(0, 9),
        completed_at: null,
      },
    ],
    assessment_results: [
      {
        assignment_id: 'as0',
        patient_id: patientIds[3],
        practitioner_id: DR_SARA,
        form_id: 'gad7',
        form_code: 'GAD-7',
        score: 9,
        max_score: 21,
        severity: 'Mild',
        severity_level: 1,
        safety_flag: false,
        incomplete: false,
        reviewed: false,
        completed_at: day(-1, 20),
      },
    ],
    templates: [
      {
        id: 'tp1',
        owner_id: null,
        shared: true,
        kind: 'message',
        title: 'Welcome',
        body: "Welcome to MindWell Clinic. I'm looking forward to our first session.",
        locale: 'en',
        form_id: null,
        created_at: day(-90, 9),
      },
      {
        id: 'tp2',
        owner_id: null,
        shared: true,
        kind: 'assessment',
        title: 'PHQ-9 check-in',
        body: 'Please fill in this short questionnaire before our next session.',
        locale: 'en',
        form_id: 'phq9',
        created_at: day(-90, 9),
      },
    ],
    transfers: [
      {
        id: 'tr1',
        patient_id: 'p-lama',
        patient_name: 'Lama Fahad',
        from_practitioner_id: DR_OMAR,
        from_practitioner_name: 'Dr Omar Khalid',
        to_practitioner_id: DR_SARA,
        to_practitioner_name: 'Dr Sara Al-Harbi',
        reason: 'Would benefit from family sessions.',
        keep_access: false,
        status: 'pending',
        created_at: day(-1, 9),
        responded_at: null,
      },
    ],
    availability_requests: [],
    reschedule_requests: [
      {
        id: 'r1',
        appointment_id: 'a4',
        patient_id: patientIds[4],
        patient_name: names[4],
        practitioner_id: DR_SARA,
        practitioner_name: 'Dr Sara Al-Harbi',
        old_start_at: day(1, 19),
        new_start_at: day(2, 18),
        reason: 'Work trip that evening.',
        status: 'pending',
        created_at: day(0, 10),
        responded_at: null,
      },
    ],
    practitioner_change_requests: [],
  };
}

const rows = buildRows();

// ---------------------------------------------------------------------------
// A tiny stand-in for the Supabase REST API, enough for the app's own queries.

function matches(row: Record<string, unknown>, key: string, raw: string) {
  const v = row[key];
  const [op, ...rest] = raw.split('.');
  const arg = rest.join('.');
  switch (op) {
    case 'eq':
      return String(v) === arg;
    case 'neq':
      return String(v) !== arg;
    case 'in':
      return arg
        .replace(/^\(|\)$/g, '')
        .split(',')
        .map((s) => s.replace(/^"|"$/g, ''))
        .includes(String(v));
    case 'is':
      return arg === 'null' ? v == null : String(v) === arg;
    case 'gte':
      return String(v) >= arg;
    case 'lte':
      return String(v) <= arg;
    case 'gt':
      return String(v) > arg;
    case 'lt':
      return String(v) < arg;
    default:
      return true;
  }
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

function filtered(table: string, params: URLSearchParams) {
  let list = rows[table] ?? [];
  for (const [key, value] of params) {
    // Filters on embedded tables (care_team.practitioner_id) are already true of the sample data.
    if (RESERVED.has(key) || key.includes('.')) continue;
    list = list.filter((r) => matches(r, key, value));
  }
  return list;
}

function json(body: unknown, status = 200) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function headerOf(init: RequestInit | undefined, name: string) {
  const h = init?.headers;
  if (!h) return '';
  if (h instanceof Headers) return h.get(name) ?? '';
  if (Array.isArray(h)) return h.find(([k]) => k.toLowerCase() === name)?.[1] ?? '';
  const rec = h as Record<string, string>;
  return Object.entries(rec).find(([k]) => k.toLowerCase() === name)?.[1] ?? '';
}

let counter = 0;
const newId = () => `demo-${Date.now().toString(36)}-${counter++}`;

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? 'GET').toUpperCase();
  const me = user(role).id;

  if (url.pathname.startsWith('/auth/v1/user')) return json(user(role));
  if (url.pathname.startsWith('/auth/v1/logout')) return json(undefined, 204);
  if (url.pathname.startsWith('/auth/')) return json(session(role));

  if (url.pathname.startsWith('/rest/v1/rpc/')) {
    const fn = url.pathname.split('/').pop();
    if (fn === 'booked_times') return json([]);
    // Every change goes through the database in the real app; the demo just accepts it.
    return json(fn === 'book_appointment' ? 'a3' : null);
  }

  const table = url.pathname.split('/').pop() ?? '';
  const single = headerOf(init, 'accept').includes('vnd.pgrst.object');
  const body = init?.body ? JSON.parse(String(init.body)) : null;

  if (method === 'GET' || method === 'HEAD') {
    let list = filtered(table, url.searchParams);
    const order = url.searchParams.get('order');
    if (order) {
      const [col, dir] = order.split(',')[0].split('.');
      list = [...list].sort(
        (a, b) => (String(a[col] ?? '') > String(b[col] ?? '') ? 1 : -1) * (dir === 'desc' ? -1 : 1),
      );
    }
    const limit = Number(url.searchParams.get('limit'));
    if (limit) list = list.slice(0, limit);
    return json(single ? (list[0] ?? null) : list);
  }

  if (method === 'POST') {
    const added = (Array.isArray(body) ? body : [body]).map((r) => ({
      id: newId(),
      created_at: new Date().toISOString(),
      author_id: me,
      author_name: role === 'patient' ? names[0] : 'Dr Sara Al-Harbi',
      sender_id: me,
      ...r,
    }));
    rows[table] = [...(rows[table] ?? []), ...added];
    return json(single ? added[0] : added, 201);
  }

  if (method === 'PATCH') {
    const hit = filtered(table, url.searchParams);
    for (const r of hit) Object.assign(r, body);
    return json(single ? (hit[0] ?? null) : hit);
  }

  if (method === 'DELETE') {
    const hit = new Set(filtered(table, url.searchParams));
    rows[table] = (rows[table] ?? []).filter((r) => !hit.has(r));
    return json([...hit]);
  }

  return json(null);
}
