import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  User,
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  GitMerge,
  Home,
  Info,
  Languages,
  MapPin,
  PieChart,
  Shield,
  Smartphone,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  browserPopupRedirectResolver,
  checkCurrentDomainAuthorized,
  db,
  getFirebaseErrorCode,
  getRedirectResult,
  googleProvider,
  handleFirestoreError,
  handleRealtimeListenerError,
  isInsideIframe,
  isOfflineFirestoreError,
  mapFirebaseAuthError,
  signInWithRedirect,
  testConnection,
} from './firebase';
import {
  AppLanguage,
  AppTab,
  AuditLogRecord,
  CandidateRecord,
  ConstituencyPick,
  ConstituencyRecord,
  ElectionConfigData,
  LeaderboardEntry,
  OfficialResultRecord,
  PartyConfig,
  SelectedSeatSummary,
  SiteVisitorRecord,
  UserPredictionData,
  UserProfileData,
} from './types/election';
import { TRANSLATIONS } from './i18n/translations';
import {
  DEFAULT_PARTIES,
  DEFAULT_PARTY_BANDS,
  TOTAL_UP_SEATS,
  calculateAllocatedSeats,
  getBandByStart,
  getBandDisplaySeats,
} from './data/upParties';
import {
  DEFAULT_ALLIANCE_BANDS,
  UP_ALLIANCES,
  calculateAllianceAllocatedSeats,
  getAllianceCodeForParty,
} from './data/upAlliances';
import { UP_403_CONSTITUENCIES } from './data/upConstituencies403';
import { parseSeatsCsv } from './utils/csvParser';
import { generateUniqueUserId } from './utils/uniqueId';
import {
  calculateOfficialAccuracy,
  calculatePredictionPoints,
  getEntryTotalPoints,
} from './utils/scoring';
import {
  buildCommunityVotesAggregate,
  serializeConstituencyVotes,
} from './utils/communityVotes';
import { recordSiteVisit } from './utils/visitorTracking';
import { HomeTab } from './components/HomeTab';
import { PartyPredictionTab } from './components/PartyPredictionTab';
import { AlliancePredictionTab } from './components/AlliancePredictionTab';
import { ConstituenciesTab } from './components/ConstituenciesTab';
import { LeaderboardSummaryTab } from './components/LeaderboardSummaryTab';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { LegalComplianceModal, ProfileModal } from './components/ProfileAndLegalModals';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AdSenseUnit } from './components/AdSenseUnit';

const LOCAL_DRAFT_KEY = 'up_mandate_draft_v1';
const THEME_KEY = 'up_mandate_theme';
const LANG_KEY = 'up_mandate_lang';

const DEFAULT_ELECTION_CONFIG: ElectionConfigData = {
  countingDateIso: '2027-03-11',
  deadlineIso: '2027-03-11T07:00:00+05:30',
  timezone: 'Asia/Kolkata',
  isLocked: false,
  blackoutActive: false,
  blackoutMessage:
    'Statutory Section 126 election silence period is active. Public forecasts are paused.',
};

function isLegacyPrefilledPartyBands(bands?: Record<string, number>): boolean {
  if (!bands) return false;
  return (
    bands.BJP === 160 &&
    bands.SP === 140 &&
    bands.BSP === 20 &&
    bands.INC === 20 &&
    bands.RLD === 20 &&
    (bands.AD ?? 0) === 0 &&
    (bands.NISHAD ?? 0) === 0 &&
    (bands.SBSP ?? 0) === 0 &&
    (bands.AIMIM ?? 0) === 0 &&
    (bands.ASP ?? 0) === 0 &&
    (bands.JANSATTA ?? 0) === 0 &&
    (bands.OTH ?? 0) === 0
  );
}

function isLegacyPrefilledAllianceBands(bands?: Record<string, number>): boolean {
  if (!bands) return false;
  return (
    bands.NDA === 180 &&
    bands.INDIA === 160 &&
    (bands.THIRD_FRONT ?? 0) === 0 &&
    bands.OTH_IND === 20
  );
}

function buildInitialPrediction(uid = 'guest'): UserPredictionData {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPredictionData>;
      const constituencyPicks = parsed.constituencyPicks || {};
      const completedCount = Object.keys(constituencyPicks).length;
      const isSubmitted = Boolean(parsed.isSubmitted);
      const rawPartyBands =
        !isSubmitted && completedCount === 0 && isLegacyPrefilledPartyBands(parsed.partyBands)
          ? {}
          : parsed.partyBands || {};
      const rawAllianceBands =
        !isSubmitted && completedCount === 0 && isLegacyPrefilledAllianceBands(parsed.allianceBands)
          ? {}
          : parsed.allianceBands || {};
      const partyBands = { ...DEFAULT_PARTY_BANDS, ...rawPartyBands };
      const allianceBands = { ...DEFAULT_ALLIANCE_BANDS, ...rawAllianceBands };
      return {
        uid,
        partyBands,
        allianceBands,
        totalAllocated: calculateAllocatedSeats(partyBands, DEFAULT_PARTIES),
        constituencyPicks,
        completedCount,
        completionPercent: Math.round((completedCount / TOTAL_UP_SEATS) * 100),
        isSubmitted,
        lastSyncedAtMs: parsed.lastSyncedAtMs,
      };
    }
  } catch {
    // ignore invalid local cache
  }
  return {
    uid,
    partyBands: { ...DEFAULT_PARTY_BANDS },
    allianceBands: { ...DEFAULT_ALLIANCE_BANDS },
    totalAllocated: calculateAllocatedSeats(DEFAULT_PARTY_BANDS, DEFAULT_PARTIES),
    constituencyPicks: {},
    completedCount: 0,
    completionPercent: 0,
    isSubmitted: false,
  };
}

function isStrictGoogleAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  const targetEmail = BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase().trim();
  const userEmail = user.email?.toLowerCase().trim();
  if (userEmail !== targetEmail) return false;
  return user.providerData.some(
    (provider) =>
      provider.providerId === 'google.com' &&
      (!provider.email || provider.email.toLowerCase().trim() === targetEmail),
  );
}

function formatCountdown(deadlineIso: string): string {
  const target = new Date(deadlineIso).getTime();
  const diff = target - Date.now();
  if (!Number.isFinite(target) || diff <= 0) return '0d 0h';
  const totalHours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}d ${hours}h`;
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${mins}m`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [summarySubView, setSummarySubView] = useState<'leaderboard' | 'summary'>('leaderboard');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

  const [prediction, setPrediction] = useState<UserPredictionData>(() => buildInitialPrediction());
  const [parties, setParties] = useState<PartyConfig[]>(DEFAULT_PARTIES);
  const [constituencyOverrides, setConstituencyOverrides] = useState<
    Record<number, Partial<ConstituencyRecord>>
  >({});
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [officialResults, setOfficialResults] = useState<Record<number, OfficialResultRecord>>({});
  const [electionConfig, setElectionConfig] = useState<ElectionConfigData>(DEFAULT_ELECTION_CONFIG);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfileData[]>([]);
  const [allUserPredictions, setAllUserPredictions] = useState<UserPredictionData[]>([]);
  const [siteVisitors, setSiteVisitors] = useState<SiteVisitorRecord[]>([]);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileEnsureLockRef = useRef<Map<string, Promise<void>>>(new Map());
  const phoneAuthFlowModeRef = useRef<'login' | 'signup' | null>(null);
  const hasAutoOpenedAdminRef = useRef(false);

  const [isSaving, setIsSaving] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(true);
  const [countdownText, setCountdownText] = useState(() =>
    formatCountdown(DEFAULT_ELECTION_CONFIG.deadlineIso),
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Sync language preference on <html> and localStorage
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  // Countdown tick
  useEffect(() => {
    setCountdownText(formatCountdown(electionConfig.deadlineIso));
    const id = setInterval(() => {
      setCountdownText(formatCountdown(electionConfig.deadlineIso));
    }, 30000);
    return () => clearInterval(id);
  }, [electionConfig.deadlineIso]);

  // Startup connection validation & anonymous site visit recording
  useEffect(() => {
    void testConnection();
    void recordSiteVisit();
  }, []);

  // Serialized, idempotent user profile loader/initializer (prevents setDoc race between onAuthStateChanged & OTP verify)
  const ensureUserProfile = useCallback(
    async (user: User, preferredName?: string) => {
      const existingLock = profileEnsureLockRef.current.get(user.uid);
      if (existingLock) {
        await existingLock;
      }

      const cleanPreferred = preferredName?.trim().slice(0, 80);

      const runPromise = (async () => {
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);

          const isPhoneOnly =
            Boolean(user.phoneNumber) &&
            !user.email &&
            user.providerData.some((p) => p.providerId === 'phone');
          const authProvider: 'google' | 'phone' = isPhoneOnly ? 'phone' : 'google';
          const phoneSuffix = user.phoneNumber ? user.phoneNumber.slice(-4) : '';
          const rawFallbackName =
            cleanPreferred ||
            user.displayName ||
            (phoneSuffix ? `UP Citizen ${phoneSuffix}` : 'UP Citizen');
          const defaultAlias = (
            cleanPreferred ||
            user.displayName ||
            (phoneSuffix ? `UP_${phoneSuffix}` : 'UP Forecaster')
          ).slice(0, 40);
          const validAlias = defaultAlias.length >= 2 ? defaultAlias : 'UP Citizen';

          const assignedUniqueId = generateUniqueUserId(user.uid);

          if (!userSnap.exists()) {
            const newProfile: Record<string, unknown> = {
              uid: user.uid,
              uniqueUserId: assignedUniqueId,
              displayName: rawFallbackName.slice(0, 80),
              publicAlias: validAlias,
              authProvider,
              membershipTier: 'FREE',
              isPro: false,
              leaderboardOptIn: true,
              consentAccepted: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (user.email) newProfile.email = user.email.slice(0, 160);
            if (user.phoneNumber) newProfile.phoneNumber = user.phoneNumber.slice(0, 24);
            if (user.photoURL) newProfile.photoURL = user.photoURL.slice(0, 500);

            await setDoc(userRef, newProfile);
            setUserProfile({
              uid: user.uid,
              uniqueUserId: assignedUniqueId,
              displayName: String(newProfile.displayName),
              publicAlias: validAlias,
              email: user.email || undefined,
              phoneNumber: user.phoneNumber || undefined,
              authProvider,
              membershipTier: 'FREE',
              photoURL: user.photoURL || undefined,
              leaderboardOptIn: true,
              consentAccepted: true,
            });
          } else {
            const data = userSnap.data() as UserProfileData;
            const resolvedUniqueId = data.uniqueUserId || assignedUniqueId;
            const needsUniqueIdBackfill = !data.uniqueUserId;
            const needsNameUpdate =
              Boolean(cleanPreferred && cleanPreferred.length >= 2 && data.displayName !== cleanPreferred);

            if (needsNameUpdate || needsUniqueIdBackfill) {
              const patch: Record<string, unknown> = {
                updatedAt: serverTimestamp(),
              };
              if (needsUniqueIdBackfill) {
                patch.uniqueUserId = resolvedUniqueId;
              }
              if (needsNameUpdate && cleanPreferred) {
                patch.displayName = cleanPreferred;
                patch.publicAlias = cleanPreferred.slice(0, 40);
              }
              await updateDoc(userRef, patch);
              setUserProfile({
                ...data,
                uniqueUserId: resolvedUniqueId,
                displayName: needsNameUpdate && cleanPreferred ? cleanPreferred : data.displayName,
                publicAlias:
                  needsNameUpdate && cleanPreferred ? cleanPreferred.slice(0, 40) : data.publicAlias,
                phoneNumber: data.phoneNumber || user.phoneNumber || undefined,
                authProvider: data.authProvider || authProvider,
              });
            } else {
              setUserProfile({
                ...data,
                uniqueUserId: resolvedUniqueId,
                phoneNumber: data.phoneNumber || user.phoneNumber || undefined,
                authProvider: data.authProvider || authProvider,
              });
            }
          }
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            const phoneSuffix = user.phoneNumber ? user.phoneNumber.slice(-4) : '';
            const fallbackAlias = (
              cleanPreferred ||
              user.displayName ||
              (phoneSuffix ? `UP_${phoneSuffix}` : 'UP Citizen')
            ).slice(0, 40);
            setUserProfile({
              uid: user.uid,
              uniqueUserId: generateUniqueUserId(user.uid),
              displayName: (cleanPreferred || user.displayName || 'Citizen').slice(0, 80),
              publicAlias: fallbackAlias.length >= 2 ? fallbackAlias : 'UP Citizen',
              email: user.email || undefined,
              phoneNumber: user.phoneNumber || undefined,
              authProvider: user.phoneNumber && !user.email ? 'phone' : 'google',
              membershipTier: 'FREE',
              photoURL: user.photoURL || undefined,
              leaderboardOptIn: true,
              consentAccepted: true,
            });
          } else {
            handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
          }
        }
      })();

      profileEnsureLockRef.current.set(user.uid, runPromise);
      try {
        await runPromise;
      } finally {
        profileEnsureLockRef.current.delete(user.uid);
      }
    },
    [],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user && phoneAuthFlowModeRef.current !== null) {
        // Wait for handlePhoneVerified to verify registration status before updating app auth state or creating a profile
        return;
      }

      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        hasAutoOpenedAdminRef.current = false;
        setUserProfile(null);
        setIsAdminUser(false);
        return;
      }

      setAuthError(null);
      const strictAdmin = isStrictGoogleAdmin(user);
      setIsAdminUser(strictAdmin);
      if (strictAdmin && !hasAutoOpenedAdminRef.current) {
        hasAutoOpenedAdminRef.current = true;
        setActiveTab('admin');
      }
      await ensureUserProfile(user);
    });

    return () => unsub();
  }, [ensureUserProfile]);

  // Firestore real-time listeners (strictly gated on authReady && firebaseUser)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    // 1. User's own prediction document
    const predRef = doc(db, 'user_predictions', uid);
    const unsubPred = onSnapshot(
      predRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as UserPredictionData;
          setPrediction({
            uid,
            partyBands: { ...DEFAULT_PARTY_BANDS, ...(d.partyBands || {}) },
            allianceBands: { ...DEFAULT_ALLIANCE_BANDS, ...(d.allianceBands || {}) },
            totalAllocated: d.totalAllocated ?? 0,
            constituencyPicks: d.constituencyPicks || {},
            completedCount: d.completedCount ?? 0,
            completionPercent: d.completionPercent ?? 0,
            isSubmitted: Boolean(d.isSubmitted),
            lastSyncedAtMs: Date.now(),
          });
        }
      },
      (error) => handleRealtimeListenerError(error, OperationType.GET, `user_predictions/${uid}`),
    );

    // 2. Public opted-in leaderboard
    const lbQuery = query(collection(db, 'leaderboard'), where('optIn', '==', true));
    const unsubLb = onSnapshot(
      lbQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LeaderboardEntry);
        setLeaderboard(list);
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'leaderboard'),
    );

    // 3. Election config
    const unsubCfg = onSnapshot(
      doc(db, 'election_config', 'global'),
      (snap) => {
        if (snap.exists()) {
          setElectionConfig(snap.data() as ElectionConfigData);
        }
      },
      (error) => handleRealtimeListenerError(error, OperationType.GET, 'election_config/global'),
    );

    // 4. Parties catalog (merge built-in UP parties with any Firestore Admin overrides)
    const unsubParties = onSnapshot(
      query(collection(db, 'parties'), orderBy('order', 'asc')),
      (snap) => {
        const mergedMap = new Map<string, PartyConfig>();
        DEFAULT_PARTIES.forEach((p) => mergedMap.set(p.code.toUpperCase(), p));
        snap.docs.forEach((d) => {
          const remote = d.data() as PartyConfig;
          const key = remote.code.toUpperCase();
          const fallback = mergedMap.get(key);
          mergedMap.set(key, {
            ...(fallback || {}),
            ...remote,
            shortName: remote.shortName || fallback?.shortName || remote.code,
          });
        });
        setParties(Array.from(mergedMap.values()).sort((a, b) => a.order - b.order));
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'parties'),
    );

    // 5. Constituency CSV overrides
    const unsubConst = onSnapshot(
      collection(db, 'constituencies'),
      (snap) => {
        const map: Record<number, Partial<ConstituencyRecord>> = {};
        snap.docs.forEach((d) => {
          const raw = d.data();
          const acNo = Number(raw.acNo);
          if (acNo >= 1 && acNo <= 403) {
            map[acNo] = {
              name: raw.name,
              district: raw.district,
              totalElectors: raw.totalElectors ?? null,
              hist2022: {
                winnerName: raw.winnerName || '',
                winnerParty: raw.winnerParty || '',
                winnerVotes: raw.winnerVotes ?? null,
                runnerUpName: raw.runnerUpName || '',
                runnerUpParty: raw.runnerUpParty || '',
                runnerUpVotes: raw.runnerUpVotes ?? null,
              },
            };
          }
        });
        setConstituencyOverrides(map);
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'constituencies'),
    );

    // 6. Managed 2027 candidates
    const unsubCands = onSnapshot(
      collection(db, 'candidates'),
      (snap) => {
        setCandidates(snap.docs.map((d) => d.data() as CandidateRecord));
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'candidates'),
    );

    // 7. Official ECI results
    const unsubResults = onSnapshot(
      collection(db, 'official_results'),
      (snap) => {
        const map: Record<number, OfficialResultRecord> = {};
        snap.docs.forEach((d) => {
          const rec = d.data() as OfficialResultRecord;
          map[rec.acNo] = rec;
        });
        setOfficialResults(map);
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'official_results'),
    );

    return () => {
      unsubPred();
      unsubLb();
      unsubCfg();
      unsubParties();
      unsubConst();
      unsubCands();
      unsubResults();
    };
  }, [authReady, firebaseUser]);

  // Admin real-time listeners: audit logs, all user profiles, all user predictions & site visitors
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdminUser || !isStrictGoogleAdmin(firebaseUser)) {
      setAuditLogs([]);
      setAllUsers([]);
      setAllUserPredictions([]);
      setSiteVisitors([]);
      return;
    }
    const unsubLogs = onSnapshot(
      collection(db, 'audit_logs'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditLogRecord, 'id'>),
        }));
        setAuditLogs(list.reverse());
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'audit_logs'),
    );
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as UserProfileData));
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'users'),
    );
    const unsubPreds = onSnapshot(
      collection(db, 'user_predictions'),
      (snap) => {
        setAllUserPredictions(snap.docs.map((d) => d.data() as UserPredictionData));
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'user_predictions'),
    );
    const unsubVisitors = onSnapshot(
      collection(db, 'site_visitors'),
      (snap) => {
        setSiteVisitors(snap.docs.map((d) => d.data() as SiteVisitorRecord));
      },
      (error) => handleRealtimeListenerError(error, OperationType.LIST, 'site_visitors'),
    );
    return () => {
      unsubLogs();
      unsubUsers();
      unsubPreds();
      unsubVisitors();
    };
  }, [authReady, firebaseUser, isAdminUser]);

  // Merged 403 Constituencies (Built-in base + Firestore Admin CSV overrides)
  const constituencies: ConstituencyRecord[] = useMemo(() => {
    return UP_403_CONSTITUENCIES.map((base) => {
      const ov = constituencyOverrides[base.acNo];
      if (!ov) return base;
      return {
        ...base,
        name: ov.name || base.name,
        district: ov.district || base.district,
        totalElectors: ov.totalElectors ?? base.totalElectors,
        hist2022: ov.hist2022
          ? {
              winnerName: ov.hist2022.winnerName || base.hist2022.winnerName,
              winnerParty: ov.hist2022.winnerParty || base.hist2022.winnerParty,
              winnerVotes: ov.hist2022.winnerVotes ?? base.hist2022.winnerVotes,
              runnerUpName: ov.hist2022.runnerUpName || base.hist2022.runnerUpName,
              runnerUpParty: ov.hist2022.runnerUpParty || base.hist2022.runnerUpParty,
              runnerUpVotes: ov.hist2022.runnerUpVotes ?? base.hist2022.runnerUpVotes,
            }
          : base.hist2022,
      };
    });
  }, [constituencyOverrides]);

  // Exact contest scoring points: +1 per prediction (party, alliance, constituency) + official accuracy points (+5/+20/+50)
  const predictionBreakdown = useMemo(
    () =>
      calculatePredictionPoints(
        prediction.partyBands,
        prediction.allianceBands,
        prediction.constituencyPicks,
      ),
    [prediction.partyBands, prediction.allianceBands, prediction.constituencyPicks],
  );

  const myLeaderboardEntry = useMemo(
    () => (firebaseUser ? leaderboard.find((e) => e.uid === firebaseUser.uid) : undefined),
    [firebaseUser, leaderboard],
  );

  const civicPoints = useMemo(() => {
    const officialPts = myLeaderboardEntry?.officialPoints ?? 0;
    return predictionBreakdown.predictionPoints + officialPts;
  }, [predictionBreakdown.predictionPoints, myLeaderboardEntry]);

  // Real-time community voting aggregate across all opted-in participants (+ current user's live picks)
  const communityVotes = useMemo(
    () =>
      buildCommunityVotesAggregate(
        leaderboard,
        parties,
        constituencies,
        firebaseUser
          ? {
              uid: firebaseUser.uid,
              partyBands: prediction.partyBands,
              allianceBands: prediction.allianceBands,
              constituencyPicks: prediction.constituencyPicks,
            }
          : undefined,
      ),
    [leaderboard, parties, constituencies, firebaseUser, prediction],
  );

  // Persist helper (local cache + Firestore cloud sync)
  const persistPredictionToCloud = useCallback(
    async (nextPred: UserPredictionData) => {
      try {
        localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(nextPred));
      } catch {
        // ignore storage quota errors
      }

      const activeUser = firebaseUser ?? auth.currentUser;
      if (!activeUser) return;

      setIsSaving(true);
      const uid = activeUser.uid;
      const predRef = doc(db, 'user_predictions', uid);
      const lbRef = doc(db, 'leaderboard', uid);

      const safeAllocated = Math.min(TOTAL_UP_SEATS, Math.max(0, Math.round(nextPred.totalAllocated)));
      const safeCompleted = Math.min(TOTAL_UP_SEATS, Math.max(0, nextPred.completedCount));
      const safePercent = Math.min(100, Math.max(0, Math.round((safeCompleted / TOTAL_UP_SEATS) * 100)));

      try {
        const existingPred = await getDoc(predRef);
        const alliancePayload = nextPred.allianceBands || DEFAULT_ALLIANCE_BANDS;
        const safeAliasForPred = (
          userProfile?.publicAlias ||
          activeUser.displayName ||
          'UP Citizen'
        ).slice(0, 40);
        const finalAliasForPred = safeAliasForPred.length >= 1 ? safeAliasForPred : 'UP Citizen';
        const tierForPred = 'FREE' as const;

        const selectedPartySeats: Record<string, SelectedSeatSummary> = {};
        let leadingParty = 'NONE';
        let maxPartySeats = 0;
        Object.entries(nextPred.partyBands || {})
          .slice(0, 20)
          .forEach(([code, bandStart]) => {
            const band = getBandByStart(bandStart);
            const seats = getBandDisplaySeats(bandStart);
            selectedPartySeats[code] = {
              bandStart: band.start,
              bandLabel: band.label,
              seats,
            };
            if (seats > maxPartySeats) {
              maxPartySeats = seats;
              leadingParty = code;
            }
          });

        const selectedAllianceSeats: Record<string, SelectedSeatSummary> = {};
        let leadingAlliance = 'NONE';
        let maxAllianceSeats = 0;
        let allianceAllocatedRaw = 0;
        UP_ALLIANCES.forEach((alliance) => {
          const bandStart = alliancePayload[alliance.code] ?? 0;
          const band = getBandByStart(bandStart);
          const seats = getBandDisplaySeats(bandStart);
          allianceAllocatedRaw += seats;
          selectedAllianceSeats[alliance.code] = {
            bandStart: band.start,
            bandLabel: band.label,
            seats,
          };
          if (seats > maxAllianceSeats) {
            maxAllianceSeats = seats;
            leadingAlliance = alliance.code;
          }
        });
        const safeAllianceAllocated = Math.min(TOTAL_UP_SEATS, Math.max(0, allianceAllocatedRaw));

        const enrichedPicks: Record<string, ConstituencyPick> = {};
        Object.entries(nextPred.constituencyPicks || {}).forEach(([acKey, pick]) => {
          const acNum = Number(acKey);
          const acMeta = UP_403_CONSTITUENCIES.find((c) => c.acNo === acNum);
          enrichedPicks[acKey] = {
            ...pick,
            acNo: pick.acNo ?? (Number.isFinite(acNum) ? acNum : undefined),
            constituencyName: pick.constituencyName || acMeta?.name || `AC #${acKey}`,
            district: pick.district || acMeta?.district || 'Uttar Pradesh',
            alliance: pick.alliance || getAllianceCodeForParty(pick.party),
          };
        });

        const alignedPredFields = {
          publicAlias: finalAliasForPred,
          membershipTier: tierForPred,
          partyBands: nextPred.partyBands,
          selectedPartySeats,
          leadingParty,
          allianceBands: alliancePayload,
          selectedAllianceSeats,
          allianceAllocated: safeAllianceAllocated,
          leadingAlliance,
          totalAllocated: safeAllocated,
          constituencyPicks: enrichedPicks,
          completedCount: safeCompleted,
          completionPercent: safePercent,
          isSubmitted: nextPred.isSubmitted,
        };

        if (!existingPred.exists()) {
          await setDoc(predRef, {
            uid,
            ...alignedPredFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(predRef, {
            ...alignedPredFields,
            updatedAt: serverTimestamp(),
          });
        }

        const uniqueUserId = userProfile?.uniqueUserId || generateUniqueUserId(uid);
        const ptsBreakdown = calculatePredictionPoints(
          nextPred.partyBands,
          alliancePayload,
          enrichedPicks,
        );
        const safePredictionPoints = Math.min(450, Math.max(0, ptsBreakdown.predictionPoints));
        const anonymizedConstituencyVotes = serializeConstituencyVotes(enrichedPicks);

        const existingLb = await getDoc(lbRef);
        if (!existingLb.exists()) {
          await setDoc(lbRef, {
            uid,
            uniqueUserId,
            publicAlias: uniqueUserId,
            optIn: userProfile?.leaderboardOptIn ?? true,
            completionPercent: safePercent,
            completedSeats: safeCompleted,
            partyAllocated: safeAllocated,
            allianceAllocated: safeAllianceAllocated,
            partyPredictionCount: ptsBreakdown.partyPredictionCount,
            alliancePredictionCount: ptsBreakdown.alliancePredictionCount,
            predictionPoints: safePredictionPoints,
            civicScore: safePredictionPoints,
            officialPoints: 0,
            correctConstituencies: 0,
            correctPartyBands: 0,
            correctAllianceBands: 0,
            partyBands: nextPred.partyBands,
            allianceBands: alliancePayload,
            constituencyVotes: anonymizedConstituencyVotes,
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingLbData = existingLb.data() as Partial<LeaderboardEntry>;
          await updateDoc(lbRef, {
            uniqueUserId: existingLbData.uniqueUserId || uniqueUserId,
            publicAlias: existingLbData.uniqueUserId || uniqueUserId,
            optIn: userProfile?.leaderboardOptIn ?? true,
            completionPercent: safePercent,
            completedSeats: safeCompleted,
            partyAllocated: safeAllocated,
            allianceAllocated: safeAllianceAllocated,
            partyPredictionCount: ptsBreakdown.partyPredictionCount,
            alliancePredictionCount: ptsBreakdown.alliancePredictionCount,
            predictionPoints: safePredictionPoints,
            civicScore: safePredictionPoints,
            correctAllianceBands: existingLbData.correctAllianceBands ?? 0,
            partyBands: nextPred.partyBands,
            allianceBands: alliancePayload,
            constituencyVotes: anonymizedConstituencyVotes,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (!isOfflineFirestoreError(err)) {
          handleFirestoreError(err, OperationType.WRITE, `user_predictions/${uid}`);
        }
      } finally {
        setIsSaving(false);
      }
    },
    [firebaseUser, userProfile],
  );

  const syncGuestDraftIfNew = useCallback(
    async (uid: string) => {
      try {
        const snap = await getDoc(doc(db, 'user_predictions', uid));
        if (!snap.exists()) {
          await persistPredictionToCloud({ ...prediction, uid });
        }
      } catch (err) {
        if (!isOfflineFirestoreError(err)) {
          console.warn('Could not sync initial guest prediction:', err);
        }
      }
    },
    [persistPredictionToCloud, prediction],
  );

  // Complete any Google redirect sign-in on standalone mobile browsers
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const redirectCred = await getRedirectResult(auth, browserPopupRedirectResolver);
        if (!cancelled && redirectCred?.user) {
          setAuthModalOpen(false);
          if (isStrictGoogleAdmin(redirectCred.user)) {
            hasAutoOpenedAdminRef.current = true;
            setIsAdminUser(true);
            setActiveTab('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          await ensureUserProfile(redirectCred.user);
          await syncGuestDraftIfNew(redirectCred.user.uid);
        }
      } catch (err) {
        if (cancelled) return;
        const code = getFirebaseErrorCode(err);
        if (!code || code === 'auth/no-auth-event') return;
        const domainCheck =
          code === 'auth/unauthorized-domain' || code === 'auth/app-not-authorized'
            ? await checkCurrentDomainAuthorized(true)
            : { authorized: null };
        setAuthError(mapFirebaseAuthError(err, language, domainCheck.authorized));
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount to capture any OAuth redirect return
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async (rethrowOnError = false) => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      if (cred.user) {
        setAuthModalOpen(false);
        if (isStrictGoogleAdmin(cred.user)) {
          hasAutoOpenedAdminRef.current = true;
          setIsAdminUser(true);
          setActiveTab('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        await ensureUserProfile(cred.user);
        await syncGuestDraftIfNew(cred.user.uid);
      }
    } catch (err) {
      const code = getFirebaseErrorCode(err);

      // Seamless fallback to full-page redirect on mobile browsers that block popups (only outside iframe)
      if (
        !isInsideIframe() &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectErr) {
          err = redirectErr;
        }
      }

      const latestCode = getFirebaseErrorCode(err);
      const shouldCheckDomain =
        latestCode === 'auth/unauthorized-domain' ||
        latestCode === 'auth/app-not-authorized' ||
        latestCode === 'auth/operation-not-allowed' ||
        latestCode === 'auth/network-request-failed';
      const domainCheck = shouldCheckDomain
        ? await checkCurrentDomainAuthorized(true)
        : { authorized: null };

      const friendly = mapFirebaseAuthError(err, language, domainCheck.authorized);
      if (rethrowOnError) {
        throw new Error(friendly);
      }
      setAuthError(friendly);
    }
  };

  const handlePhoneVerified = async (
    user: User,
    mode: 'login' | 'signup',
    displayNameInput?: string,
  ): Promise<{ ok: boolean; reason?: 'NOT_REGISTERED' }> => {
    setAuthError(null);
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      if (mode === 'login') {
        const existingData = userSnap.exists() ? (userSnap.data() as UserProfileData) : null;
        const hasRegisteredProfile = Boolean(
          existingData &&
            typeof existingData.displayName === 'string' &&
            existingData.displayName.trim().length >= 2,
        );

        if (!hasRegisteredProfile) {
          // User has not signed up with their mobile number and name yet — reject login and clean up session
          try {
            await deleteUser(user);
          } catch {
            try {
              await signOut(auth);
            } catch {
              // ignore cleanup sign-out error
            }
          }
          phoneAuthFlowModeRef.current = null;
          setFirebaseUser(null);
          setUserProfile(null);
          setIsAdminUser(false);
          return { ok: false, reason: 'NOT_REGISTERED' };
        }

        // Registered returning user — complete login directly without asking for name
        phoneAuthFlowModeRef.current = null;
        setFirebaseUser(user);
        setAuthReady(true);
        setIsAdminUser(isStrictGoogleAdmin(user));
        await ensureUserProfile(user);
        await syncGuestDraftIfNew(user.uid);
        return { ok: true };
      }

      // Sign Up flow (first-time user with required name + mobile number)
      phoneAuthFlowModeRef.current = null;
      setFirebaseUser(user);
      setAuthReady(true);
      setIsAdminUser(isStrictGoogleAdmin(user));
      await ensureUserProfile(user, displayNameInput);
      await syncGuestDraftIfNew(user.uid);
      return { ok: true };
    } catch (err) {
      phoneAuthFlowModeRef.current = null;
      if (mode === 'login') {
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
        setFirebaseUser(null);
        setUserProfile(null);
      }
      throw err;
    }
  };

  const scheduleDebouncedCloudSync = useCallback(
    (nextPred: UserPredictionData, canSync: boolean) => {
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
      }
      if (!firebaseUser || electionConfig.isLocked || !canSync) return;
      autoSyncTimerRef.current = setTimeout(() => {
        void persistPredictionToCloud(nextPred);
      }, 1200);
    },
    [firebaseUser, electionConfig.isLocked, persistPredictionToCloud],
  );

  const handleUpdatePartyBands = async (
    nextBands: Record<string, number>,
    saveToCloud = false,
  ) => {
    const totalAllocated = calculateAllocatedSeats(nextBands, parties);
    const nextPred: UserPredictionData = {
      ...prediction,
      partyBands: nextBands,
      totalAllocated,
      lastSyncedAtMs: Date.now(),
    };
    setPrediction(nextPred);
    try {
      localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(nextPred));
    } catch {
      // ignore
    }
    if (saveToCloud && totalAllocated <= TOTAL_UP_SEATS) {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
      await persistPredictionToCloud(nextPred);
    } else {
      scheduleDebouncedCloudSync(nextPred, totalAllocated <= TOTAL_UP_SEATS);
    }
  };

  const handleUpdateAllianceBands = async (
    nextAllianceBands: Record<string, number>,
    saveToCloud = false,
  ) => {
    const allianceAllocated = calculateAllianceAllocatedSeats(nextAllianceBands);
    const nextPred: UserPredictionData = {
      ...prediction,
      allianceBands: nextAllianceBands,
      allianceAllocated,
      lastSyncedAtMs: Date.now(),
    };
    setPrediction(nextPred);
    try {
      localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(nextPred));
    } catch {
      // ignore
    }
    if (saveToCloud && allianceAllocated <= TOTAL_UP_SEATS) {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
      await persistPredictionToCloud(nextPred);
    } else {
      scheduleDebouncedCloudSync(nextPred, allianceAllocated <= TOTAL_UP_SEATS);
    }
  };

  const handleSelectCandidate = async (acNo: number, pick: ConstituencyPick) => {
    const seatMeta = constituencies.find((c) => c.acNo === acNo);
    const enrichedPick: ConstituencyPick = {
      ...pick,
      acNo,
      constituencyName: seatMeta?.name || `AC #${acNo}`,
      district: seatMeta?.district || 'Uttar Pradesh',
      alliance: getAllianceCodeForParty(pick.party),
    };
    const nextPicks = {
      ...prediction.constituencyPicks,
      [String(acNo)]: enrichedPick,
    };
    const completedCount = Object.keys(nextPicks).length;
    const nextPred: UserPredictionData = {
      ...prediction,
      constituencyPicks: nextPicks,
      completedCount,
      completionPercent: Math.round((completedCount / TOTAL_UP_SEATS) * 100),
      lastSyncedAtMs: Date.now(),
    };
    setPrediction(nextPred);
    await persistPredictionToCloud(nextPred);
  };

  const handleSubmitForecast = async () => {
    const nextPred: UserPredictionData = {
      ...prediction,
      isSubmitted: true,
      lastSyncedAtMs: Date.now(),
    };
    setPrediction(nextPred);
    await persistPredictionToCloud(nextPred);
  };

  const handleUpdateProfile = async (alias: string, leaderboardOptIn: boolean) => {
    if (!firebaseUser) return;
    const safeAlias = alias.slice(0, 40);
    const uniqueUserId = userProfile?.uniqueUserId || generateUniqueUserId(firebaseUser.uid);
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        publicAlias: safeAlias,
        leaderboardOptIn,
        updatedAt: serverTimestamp(),
      });
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        const existingLbData = lbSnap.data() as Partial<LeaderboardEntry>;
        const preservedId = existingLbData.uniqueUserId || uniqueUserId;
        await updateDoc(lbRef, {
          uniqueUserId: preservedId,
          publicAlias: preservedId,
          optIn: leaderboardOptIn,
          updatedAt: serverTimestamp(),
        });
      }
      setUserProfile((prev) =>
        prev ? { ...prev, uniqueUserId, publicAlias: safeAlias, leaderboardOptIn } : prev,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const handleDeleteAccountData = async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    try {
      await deleteDoc(doc(db, 'user_predictions', uid));
      await deleteDoc(doc(db, 'leaderboard', uid));
      await deleteDoc(doc(db, 'users', uid));
      localStorage.removeItem(LOCAL_DRAFT_KEY);
      try {
        await deleteUser(firebaseUser);
      } catch {
        await signOut(auth);
      }
      setProfileModalOpen(false);
      setPrediction(buildInitialPrediction('guest'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  };

  const handleSignOut = async () => {
    setIsAdminUser(false);
    setActiveTab((prev) => (prev === 'admin' ? 'home' : prev));
    await signOut(auth);
    setProfileModalOpen(false);
  };

  // Admin handlers
  const logAdminAction = async (action: string, summary: string) => {
    if (!firebaseUser || !isStrictGoogleAdmin(firebaseUser)) return;
    const logId = `log_${Date.now()}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: firebaseUser.uid,
      actorEmail: firebaseUser.email || '',
      action: action.slice(0, 100),
      summary: summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  };

  const handleImportSeatsCsv = async (csvText: string): Promise<number> => {
    const rows = parseSeatsCsv(csvText);
    if (rows.length === 0) return 0;

    // Firestore batches support up to 500 writes; split safely
    const chunkSize = 200;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = rows.slice(i, i + chunkSize);
      slice.forEach((row) => {
        const base = UP_403_CONSTITUENCIES.find((c) => c.acNo === row.acNo);
        const docData: Record<string, unknown> = {
          acNo: row.acNo,
          name: row.name.slice(0, 120),
          district: (row.district || base?.district || 'Uttar Pradesh').slice(0, 80),
          winnerName: row.winnerName.slice(0, 120),
          winnerParty: row.winnerParty.slice(0, 30),
          runnerUpName: row.runnerUpName.slice(0, 120),
          runnerUpParty: row.runnerUpParty.slice(0, 30),
          updatedAt: serverTimestamp(),
        };
        if (row.totalElectors !== null) docData.totalElectors = row.totalElectors;
        if (row.winnerVotes !== null) docData.winnerVotes = row.winnerVotes;
        if (row.runnerUpVotes !== null) docData.runnerUpVotes = row.runnerUpVotes;
        batch.set(doc(db, 'constituencies', String(row.acNo)), docData);
      });
      await batch.commit();
    }

    await logAdminAction('IMPORT_SEATS_CSV', `Imported ${rows.length} constituency rows from CSV`);
    return rows.length;
  };

  const handleSaveCandidate = async (cand: CandidateRecord) => {
    const docData: Record<string, unknown> = {
      id: cand.id,
      acNo: cand.acNo,
      name: cand.name.slice(0, 120),
      party: cand.party.slice(0, 30),
      status: cand.status,
      source: cand.source.slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    if (cand.photoUrl) docData.photoUrl = cand.photoUrl.slice(0, 500);
    await setDoc(doc(db, 'candidates', cand.id), docData);
    await logAdminAction('SAVE_CANDIDATE', `Saved ${cand.name} (${cand.party}) for AC #${cand.acNo}`);
  };

  const handleImportCandidatesCsv = async (cands: CandidateRecord[]): Promise<number> => {
    const chunkSize = 200;
    for (let i = 0; i < cands.length; i += chunkSize) {
      const batch = writeBatch(db);
      cands.slice(i, i + chunkSize).forEach((cand) => {
        const docData: Record<string, unknown> = {
          id: cand.id,
          acNo: cand.acNo,
          name: cand.name.slice(0, 120),
          party: cand.party.slice(0, 30),
          status: cand.status,
          source: cand.source.slice(0, 200),
          updatedAt: serverTimestamp(),
        };
        if (cand.photoUrl) docData.photoUrl = cand.photoUrl.slice(0, 500);
        batch.set(doc(db, 'candidates', cand.id), docData);
      });
      await batch.commit();
    }
    await logAdminAction('IMPORT_CANDIDATES_CSV', `Bulk uploaded ${cands.length} 2027 candidates`);
    return cands.length;
  };

  const handleDeleteCandidate = async (id: string) => {
    await deleteDoc(doc(db, 'candidates', id));
    await logAdminAction('DELETE_CANDIDATE', `Removed candidate ${id}`);
  };

  const handleSaveParty = async (party: PartyConfig) => {
    await setDoc(doc(db, 'parties', party.code), {
      code: party.code.slice(0, 20),
      name: party.name.slice(0, 100),
      color: party.color.slice(0, 20),
      active: party.active,
      order: party.order,
      results2007: party.results2007,
      results2012: party.results2012,
      results2017: party.results2017,
      results2022: party.results2022,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('SAVE_PARTY', `Updated party ${party.code} (active=${party.active})`);
  };

  const handleSaveElectionConfig = async (cfg: ElectionConfigData) => {
    await setDoc(doc(db, 'election_config', 'global'), {
      countingDateIso: cfg.countingDateIso.slice(0, 60),
      deadlineIso: cfg.deadlineIso.slice(0, 60),
      timezone: cfg.timezone.slice(0, 40),
      isLocked: cfg.isLocked,
      blackoutActive: cfg.blackoutActive,
      blackoutMessage: cfg.blackoutMessage.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      'UPDATE_ELECTION_CONFIG',
      `Locked=${cfg.isLocked}, Blackout=${cfg.blackoutActive}, Deadline=${cfg.deadlineIso}`,
    );
  };

  const handleSaveOfficialResult = async (res: OfficialResultRecord) => {
    await setDoc(doc(db, 'official_results', String(res.acNo)), {
      acNo: res.acNo,
      winnerName: res.winnerName.slice(0, 120),
      winnerParty: res.winnerParty.slice(0, 30),
      winnerVotes: res.winnerVotes,
      declared: res.declared,
      sourceUrl: res.sourceUrl.slice(0, 500),
      verifiedAt: serverTimestamp(),
    });
    await logAdminAction('VERIFY_OFFICIAL_RESULT', `AC #${res.acNo}: ${res.winnerName} (${res.winnerParty})`);
  };

  const handleRecalculateLeaderboard = async (): Promise<number> => {
    const [predsSnap, lbSnap] = await Promise.all([
      getDocs(collection(db, 'user_predictions')),
      getDocs(collection(db, 'leaderboard')),
    ]);
    const lbMap = new Map<string, Partial<LeaderboardEntry>>();
    lbSnap.docs.forEach((d) => lbMap.set(d.id, d.data() as Partial<LeaderboardEntry>));
    const officialList = Object.values(officialResults).filter((r) => r.declared);

    let count = 0;
    const docsToProcess = predsSnap.docs;
    const chunkSize = 200;

    for (let i = 0; i < docsToProcess.length; i += chunkSize) {
      const batch = writeBatch(db);
      docsToProcess.slice(i, i + chunkSize).forEach((d) => {
        const p = d.data() as UserPredictionData;
        const existingLb = lbMap.get(d.id);
        const uniqueUserId = existingLb?.uniqueUserId || generateUniqueUserId(d.id);
        const ptsBreakdown = calculatePredictionPoints(
          p.partyBands,
          p.allianceBands,
          p.constituencyPicks,
        );
        const accuracy = calculateOfficialAccuracy(
          p.partyBands,
          p.allianceBands,
          p.constituencyPicks,
          officialResults,
        );
        const safeAllocated = Math.min(TOTAL_UP_SEATS, Math.max(0, Math.round(p.totalAllocated ?? 0)));
        const safeAllianceAllocated = Math.min(
          TOTAL_UP_SEATS,
          Math.max(0, Math.round(p.allianceAllocated ?? calculateAllianceAllocatedSeats(p.allianceBands || DEFAULT_ALLIANCE_BANDS))),
        );
        const safeCompleted = Math.min(
          TOTAL_UP_SEATS,
          Math.max(0, Object.keys(p.constituencyPicks || {}).length),
        );
        const safePercent = Math.min(100, Math.round((safeCompleted / TOTAL_UP_SEATS) * 100));

        batch.set(doc(db, 'leaderboard', d.id), {
          uid: d.id,
          uniqueUserId,
          publicAlias: uniqueUserId,
          optIn: existingLb?.optIn ?? true,
          completionPercent: safePercent,
          completedSeats: safeCompleted,
          partyAllocated: safeAllocated,
          allianceAllocated: safeAllianceAllocated,
          partyPredictionCount: ptsBreakdown.partyPredictionCount,
          alliancePredictionCount: ptsBreakdown.alliancePredictionCount,
          predictionPoints: Math.min(450, ptsBreakdown.predictionPoints),
          civicScore: Math.min(450, ptsBreakdown.predictionPoints),
          officialPoints: Math.min(5000, accuracy.officialPoints),
          correctConstituencies: accuracy.correctConstituencies,
          correctPartyBands: accuracy.correctPartyBands,
          correctAllianceBands: accuracy.correctAllianceBands,
          partyBands: p.partyBands || DEFAULT_PARTY_BANDS,
          allianceBands: p.allianceBands || DEFAULT_ALLIANCE_BANDS,
          constituencyVotes: serializeConstituencyVotes(p.constituencyPicks || {}),
          updatedAt: serverTimestamp(),
        });
        count++;
      });
      await batch.commit();
    }

    await logAdminAction(
      'RECALCULATE_LEADERBOARD',
      `Scored ${count} users (+5 candidate, +20 party ±10, +50 alliance ±10, +1/prediction) against ${officialList.length} ECI results`,
    );
    return count;
  };

  const userRankDisplay = useMemo(() => {
    if (!firebaseUser) return 'Contest';
    const sorted = [...leaderboard].sort(
      (a, b) => getEntryTotalPoints(b) - getEntryTotalPoints(a),
    );
    const idx = sorted.findIndex((e) => e.uid === firebaseUser.uid);
    if (idx < 0 || sorted.length === 0) return 'Forecaster';
    return `Rank #${idx + 1}`;
  }, [firebaseUser, leaderboard]);

  const canAccessAdmin = isAdminUser && isStrictGoogleAdmin(firebaseUser);

  useEffect(() => {
    if (!canAccessAdmin && activeTab === 'admin') {
      setActiveTab('home');
    }
  }, [canAccessAdmin, activeTab]);

  const navigateTo = (tab: AppTab, subView?: 'leaderboard' | 'summary') => {
    if (tab === 'admin' && !canAccessAdmin) {
      setActiveTab('home');
      return;
    }
    if (subView) setSummarySubView(subView);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const t = TRANSLATIONS[language];

  const headerTitle =
    activeTab === 'home'
      ? t.headers.home
      : activeTab === 'parties'
      ? t.headers.parties
      : activeTab === 'alliances'
      ? t.headers.alliances
      : activeTab === 'constituencies'
      ? t.headers.constituencies
      : activeTab === 'admin'
      ? t.headers.admin
      : t.headers.leaderboard;

  useEffect(() => {
    document.title =
      activeTab === 'home'
        ? `UP Janmat — ${t.brandSub}`
        : `UP Janmat — ${headerTitle}`;
  }, [activeTab, headerTitle, t.brandSub]);

  const handleFinishLoading = useCallback(() => {
    setShowLoadingScreen(false);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <LoadingScreen
      visible={showLoadingScreen}
      language={language}
      authReady={authReady}
      onFinish={handleFinishLoading}
    />
    <div className="min-h-dvh flex flex-col bg-[#F4F6FB] dark:bg-[#050A16] up-desi-jaali text-slate-900 dark:text-slate-100 pb-22 md:pb-10">
      {/* Material Design 3 + Neon Illuminated Top Navigation Bar */}
      <header className="sticky top-0 z-40 pt-safe bg-[#060E22]/94 backdrop-blur-2xl text-white border-b border-cyan-400/20 shadow-[0_8px_30px_-10px_rgba(5,10,24,0.68),0_0_24px_-12px_rgba(56,189,248,0.35)]">
        <OfflineIndicator language={language} />
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[68px] flex items-center justify-between gap-3 sm:gap-5 lg:gap-8 overflow-hidden">
          {/* Zone 1: Brand / Back */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 md:flex-none shrink">
            {activeTab !== 'home' && (
              <button
                type="button"
                onClick={() => navigateTo('home')}
                aria-label="Back to Home"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-cyan-400/20 border border-white/10 flex items-center justify-center transition-colors up-md3-ripple cursor-pointer md:hidden shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap min-w-0 group"
            >
              <div className="p-[1.5px] rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-amber-400 shadow-[0_0_16px_rgba(56,189,248,0.45)] group-hover:scale-105 transition-transform duration-200 shrink-0">
                <img
                  src="./assets/aistudio/UP_Election_App_Icon_1024_d13a55bb.jpg"
                  alt="UP Janmat"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-[10.5px] object-cover block"
                />
              </div>
              <span className="flex flex-col text-left min-w-0 leading-tight">
                <span className="font-display font-bold text-[17px] sm:text-xl tracking-tight truncate">
                  UP <span className="text-amber-400 up-neon-text-gold">Janmat</span>
                </span>
                {activeTab !== 'home' && (
                  <span className="md:hidden text-[10.5px] font-medium text-cyan-200/90 truncate">
                    {headerTitle}
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* Zone 2: Desktop Single-Line Editorial Nav Links with Luminous Neon Indicator */}
          <nav className="hidden md:flex items-center justify-center min-w-0 flex-1 gap-5 lg:gap-7 text-sm font-medium text-slate-300 overflow-x-auto no-scrollbar">
            {[
              { id: 'home', label: t.nav.home },
              { id: 'parties', label: t.nav.parties },
              { id: 'alliances', label: t.nav.alliances },
              { id: 'constituencies', label: t.nav.constituencies },
              { id: 'leaderboard', label: t.nav.leaderboard },
            ].map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id as AppTab)}
                  className={`relative py-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-white font-semibold up-neon-text-cyan'
                      : 'hover:text-cyan-200'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="activeDesktopNav"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.85)]"
                    />
                  )}
                </button>
              );
            })}
            {canAccessAdmin && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className={`relative px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 text-xs border ${
                  activeTab === 'admin'
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-amber-400/12 text-amber-200 border-amber-400/35 hover:bg-amber-400/20 hover:text-white font-semibold'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'एडमिन पोर्टल' : 'Admin Portal'}</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Language Toggle (EN / हिं) + Legal Info + Profile / Account Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language Switcher"
              className="h-9 sm:h-10 p-0.5 rounded-lg bg-white/8 border border-white/15 flex items-center"
            >
              <Languages className="w-3.5 h-3.5 text-slate-300 ml-1.5 mr-1 hidden xl:block" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`h-8 sm:h-8.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`h-8 sm:h-8.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'hi'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                हिं
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLegalModalOpen(true)}
              aria-label="Legal Compliance & Scoring Rules"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/8 hover:bg-cyan-400/18 border border-cyan-400/20 text-cyan-300 flex items-center justify-center transition-colors up-md3-ripple cursor-pointer shrink-0"
            >
              <Info className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </button>

            <button
              type="button"
              onClick={() => (firebaseUser ? setProfileModalOpen(true) : setAuthModalOpen(true))}
              aria-label="Account, Mobile OTP and Settings"
              className="h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:brightness-105 text-slate-950 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 up-md3-ripple up-gold-rim"
            >
              {firebaseUser ? (
                <UserIcon className="w-4 h-4 shrink-0" />
              ) : (
                <Smartphone className="w-4 h-4 shrink-0" />
              )}
              <span className="hidden sm:inline md:hidden lg:inline max-w-[120px] truncate">
                {firebaseUser
                  ? userProfile?.publicAlias || t.auth.account
                  : t.auth.signIn}
              </span>
            </button>
          </div>
        </div>
        <div className="up-tiranga-bar w-full" aria-hidden="true" />
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7">
        {authError && (
          <div className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3.5 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-start justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <div className="leading-relaxed break-words">{authError}</div>
              {authError.includes('unauthorized-domain') && (
                <a
                  href="https://console.firebase.google.com/project/lic-call-centre/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-[11px] hover:opacity-90"
                >
                  <span>
                    {language === 'hi'
                      ? 'Firebase Console → Authorized Domains खोलें'
                      : 'Open Firebase Authorized Domains →'}
                  </span>
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              aria-label="Dismiss authentication message"
              className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-900/70 hover:bg-rose-200 dark:hover:bg-rose-800 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div style={{ perspective: '1400px' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 14, rotateX: -3.5, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, rotateX: 2.5, scale: 0.99 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: '50% 0%' }}
            >

        {activeTab === 'home' && (
          <HomeTab
            userProfile={userProfile}
            isSignedIn={Boolean(firebaseUser)}
            isSyncing={isSaving}
            language={language}
            prediction={prediction}
            parties={parties}
            electionConfig={electionConfig}
            countdownText={countdownText}
            userRankDisplay={userRankDisplay}
            civicPoints={civicPoints}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onNavigate={navigateTo}
            onOpenLegal={() => setLegalModalOpen(true)}
          />
        )}

        {activeTab === 'parties' && (
          <PartyPredictionTab
            parties={parties}
            prediction={prediction}
            electionConfig={electionConfig}
            isSignedIn={Boolean(firebaseUser)}
            isSaving={isSaving}
            language={language}
            communityVotes={communityVotes}
            onUpdatePartyBands={handleUpdatePartyBands}
            onGoogleSignIn={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'alliances' && (
          <AlliancePredictionTab
            prediction={prediction}
            electionConfig={electionConfig}
            isSignedIn={Boolean(firebaseUser)}
            isSaving={isSaving}
            language={language}
            communityVotes={communityVotes}
            onUpdateAllianceBands={handleUpdateAllianceBands}
            onGoogleSignIn={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'constituencies' && (
          <ConstituenciesTab
            constituencies={constituencies}
            candidates={candidates}
            parties={parties}
            officialResults={officialResults}
            prediction={prediction}
            electionConfig={electionConfig}
            isSaving={isSaving}
            language={language}
            communityVotes={communityVotes}
            onSelectCandidate={handleSelectCandidate}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardSummaryTab
            key={summarySubView}
            initialSubView={summarySubView}
            userProfile={userProfile}
            isSignedIn={Boolean(firebaseUser)}
            language={language}
            prediction={prediction}
            parties={parties}
            constituencies={constituencies}
            leaderboard={leaderboard}
            communityVotes={communityVotes}
            electionConfig={electionConfig}
            countdownText={countdownText}
            civicPoints={civicPoints}
            onNavigate={navigateTo}
            onSubmitForecast={handleSubmitForecast}
            onOpenAuthModal={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'admin' && canAccessAdmin && (
          <AdminDashboard
            adminEmail={firebaseUser?.email || BOOTSTRAPPED_ADMIN_EMAIL}
            parties={parties}
            constituencies={constituencies}
            candidates={candidates}
            electionConfig={electionConfig}
            officialResults={officialResults}
            leaderboard={leaderboard}
            allUsers={allUsers}
            allUserPredictions={allUserPredictions}
            siteVisitors={siteVisitors}
            auditLogs={auditLogs}
            onImportSeatsCsv={handleImportSeatsCsv}
            onSaveCandidate={handleSaveCandidate}
            onImportCandidatesCsv={handleImportCandidatesCsv}
            onDeleteCandidate={handleDeleteCandidate}
            onSaveParty={handleSaveParty}
            onSaveElectionConfig={handleSaveElectionConfig}
            onSaveOfficialResult={handleSaveOfficialResult}
            onRecalculateLeaderboard={handleRecalculateLeaderboard}
          />
        )}

        {activeTab !== 'admin' && (
          <div className="space-y-4">
            {/* Up2027 Display Ad Unit (upjanmat.in) */}
            <AdSenseUnit
              key={`adsense-up2027-${activeTab}`}
              adClient="ca-pub-1820309084512776"
              adSlot="8224294627"
            />
            {/* Nkm Display Ad Unit */}
            <AdSenseUnit
              key={`adsense-nkm-${activeTab}`}
              adClient="ca-pub-1820309084512776"
              adSlot="7029020659"
            />
          </div>
        )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Material Design 3 Fixed Bottom Navigation Bar with Luminous Neon Active Indicator */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#071024]/94 backdrop-blur-2xl border-t border-blue-200/70 dark:border-cyan-400/20 pb-safe shadow-[0_-8px_28px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_-10px_32px_-8px_rgba(0,0,0,0.65)]"
      >
        <div className={`grid h-[62px] items-center px-1 ${canAccessAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {[
            { id: 'home', label: t.nav.home, Icon: Home },
            { id: 'parties', label: t.nav.parties, Icon: PieChart },
            { id: 'alliances', label: t.nav.alliances, Icon: GitMerge },
            { id: 'constituencies', label: t.nav.constituencies, Icon: MapPin },
            { id: 'leaderboard', label: t.nav.leaderboard, Icon: Trophy },
            ...(canAccessAdmin ? [{ id: 'admin', label: t.nav.admin, Icon: Shield }] : []),
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id as AppTab)}
                className={`flex flex-col items-center justify-center gap-0.5 h-full min-h-[48px] transition-colors cursor-pointer up-md3-ripple px-0.5 ${
                  active
                    ? 'text-[#1D4ED8] dark:text-cyan-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className="relative w-12 h-7 rounded-full flex items-center justify-center">
                  {active && (
                    <motion.span
                      layoutId="activeMobileNavPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-blue-600/14 via-cyan-500/20 to-blue-600/14 dark:from-cyan-400/22 dark:via-blue-500/26 dark:to-amber-400/20 ring-1 ring-cyan-500/35 dark:ring-cyan-400/45 shadow-[0_0_14px_rgba(56,189,248,0.35)]"
                    />
                  )}
                  <Icon className={`relative z-10 w-[18px] h-[18px] transition-transform duration-200 ${active ? 'stroke-[2.4] scale-110' : 'stroke-[1.8]'}`} />
                </span>
                <span className={`text-[10px] tracking-tight truncate max-w-full leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        language={language}
        onGoogleSignIn={() => handleGoogleSignIn(true)}
        onPhoneAuthModeStart={(mode) => {
          phoneAuthFlowModeRef.current = mode;
        }}
        onPhoneAuthModeEnd={() => {
          phoneAuthFlowModeRef.current = null;
        }}
        onPhoneVerified={handlePhoneVerified}
      />

      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        userProfile={userProfile}
        prediction={prediction}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={canAccessAdmin}
        darkMode={darkMode}
        language={language}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onUpdateProfile={handleUpdateProfile}
        onDeleteAccountData={handleDeleteAccountData}
        onSignOut={handleSignOut}
        onOpenAdmin={() => navigateTo('admin')}
      />

      <LegalComplianceModal
        open={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
      />
    </div>
    </MotionConfig>
  );
}
