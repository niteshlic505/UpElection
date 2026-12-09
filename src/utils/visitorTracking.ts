import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const VISITOR_ID_KEY = 'up_janmat_visitor_id_v1';
const VISITOR_CREATED_KEY = 'up_janmat_visitor_created_v1';
const SESSION_LOGGED_KEY = 'up_janmat_visit_logged_v1';
const VISITOR_ID_REGEX = /^vis_[a-zA-Z0-9]{12,28}$/;

function createRandomVisitorId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      suffix += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 16; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `vis_${suffix}`;
}

export function getTodayIstDateString(): string {
  try {
    // Format YYYY-MM-DD in Asia/Kolkata (IST) for consistent Indian daily metrics
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    const candidate = `${y}-${m}-${d}`;
    if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(candidate)) {
      return candidate;
    }
  } catch {
    // fallback to UTC ISO date
  }
  return new Date().toISOString().slice(0, 10);
}

function detectDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    return 'tablet';
  }
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

/**
 * Records an anonymous, privacy-safe site visit in `/site_visitors/{visitorId}`
 * once per browser session (no PII stored).
 */
export async function recordSiteVisit(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (sessionStorage.getItem(SESSION_LOGGED_KEY) === '1') {
      return;
    }
    sessionStorage.setItem(SESSION_LOGGED_KEY, '1');
  } catch {
    // ignore storage errors in restricted contexts
  }

  let visitorId = '';
  let alreadyCreated = false;
  try {
    const stored = localStorage.getItem(VISITOR_ID_KEY) || '';
    if (VISITOR_ID_REGEX.test(stored)) {
      visitorId = stored;
      alreadyCreated = localStorage.getItem(VISITOR_CREATED_KEY) === '1';
    } else {
      visitorId = createRandomVisitorId();
      localStorage.setItem(VISITOR_ID_KEY, visitorId);
      localStorage.removeItem(VISITOR_CREATED_KEY);
    }
  } catch {
    visitorId = createRandomVisitorId();
  }

  const today = getTodayIstDateString();
  const deviceType = detectDeviceType();
  const ref = doc(db, 'site_visitors', visitorId);

  try {
    if (alreadyCreated) {
      await updateDoc(ref, {
        visitCount: increment(1),
        lastVisitedDate: today,
        deviceType,
        lastVisitedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(ref, {
      visitorId,
      visitCount: 1,
      firstVisitedDate: today,
      lastVisitedDate: today,
      deviceType,
      firstVisitedAt: serverTimestamp(),
      lastVisitedAt: serverTimestamp(),
    });
    try {
      localStorage.setItem(VISITOR_CREATED_KEY, '1');
    } catch {
      // ignore
    }
  } catch (err) {
    // If updateDoc failed because document does not exist, recreate with a fresh ID
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (alreadyCreated && code.includes('not-found')) {
      try {
        const freshId = createRandomVisitorId();
        await setDoc(doc(db, 'site_visitors', freshId), {
          visitorId: freshId,
          visitCount: 1,
          firstVisitedDate: today,
          lastVisitedDate: today,
          deviceType,
          firstVisitedAt: serverTimestamp(),
          lastVisitedAt: serverTimestamp(),
        });
        try {
          localStorage.setItem(VISITOR_ID_KEY, freshId);
          localStorage.setItem(VISITOR_CREATED_KEY, '1');
        } catch {
          // ignore
        }
      } catch {
        // non-blocking telemetry
      }
    } else if (!alreadyCreated && code.includes('permission-denied')) {
      try {
        await updateDoc(ref, {
          visitCount: increment(1),
          lastVisitedDate: today,
          deviceType,
          lastVisitedAt: serverTimestamp(),
        });
        try {
          localStorage.setItem(VISITOR_CREATED_KEY, '1');
        } catch {
          // ignore
        }
      } catch {
        // non-blocking telemetry
      }
    }
  }
}
