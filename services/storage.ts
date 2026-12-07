import { FullDatabase, STORAGE_KEYS, User, ThemeColor } from '../types';
import { defaultDb } from '../data/db';
import { hashPassword, isPasswordHashed } from './crypto';

let usersInitPromise: Promise<void> | null = null;

const hashUsersIfNeeded = async (users: User[]): Promise<{ users: User[]; changed: boolean }> => {
  let changed = false;
  const processed = await Promise.all(
    users.map(async (u) => {
      if (!u.password) {
        return u;
      }
      if (!isPasswordHashed(u.password)) {
        changed = true;
        const hashedPassword = await hashPassword(u.password);
        return { ...u, password: hashedPassword };
      }
      return u;
    })
  );
  return { users: processed, changed };
};

const sanitizeActiveSession = () => {
  const sessionStr = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
  if (!sessionStr) return;
  try {
    const sessionUser = JSON.parse(sessionStr);
    if (sessionUser && typeof sessionUser === 'object' && 'password' in sessionUser) {
      const { password: _removed, ...safeSession } = sessionUser;
      localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(safeSession));
    }
  } catch {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
  }
};

export const storageService = {
  /**
   * Synchronously initialize non-sensitive LocalStorage keys from db.ts if missing.
   * Users are initialized via ensureUsersEncrypted() so plaintext passwords are never written to localStorage.
   */
  initializeSync: () => {
    const hasKey = (key: string) => localStorage.getItem(key) !== null;

    if (!hasKey(STORAGE_KEYS.TEAMS)) {
      localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(defaultDb.teams));
    }

    if (!hasKey(STORAGE_KEYS.DATA)) {
      localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(defaultDb.matches));
    }

    if (!hasKey(STORAGE_KEYS.OPPONENTS)) {
      localStorage.setItem(STORAGE_KEYS.OPPONENTS, JSON.stringify(defaultDb.opponents));
    }

    if (!hasKey(STORAGE_KEYS.SEASONS)) {
      localStorage.setItem(STORAGE_KEYS.SEASONS, JSON.stringify(defaultDb.seasons));
    }

    if (!hasKey(STORAGE_KEYS.VENUES)) {
      localStorage.setItem(STORAGE_KEYS.VENUES, JSON.stringify(defaultDb.venues));
    }

    if (!hasKey(STORAGE_KEYS.PLAYERS)) {
      localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(defaultDb.players));
    }

    if (!hasKey(STORAGE_KEYS.THEME)) {
      const theme = defaultDb.theme || 'emerald';
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    }

    // Immediately strip password from any existing cached session
    sanitizeActiveSession();
  },

  /**
   * Ensure users in localStorage are initialized and all stored passwords are PBKDF2-SHA256 hashed,
   * and remove any plaintext password cached in CURRENT_SESSION.
   */
  ensureUsersEncrypted: async (): Promise<void> => {
    if (usersInitPromise) return usersInitPromise;

    usersInitPromise = (async () => {
      sanitizeActiveSession();

      const existingStr = localStorage.getItem(STORAGE_KEYS.USERS);
      if (existingStr === null) {
        const { users: hashedUsers } = await hashUsersIfNeeded(defaultDb.users as User[]);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(hashedUsers));
        return;
      }

      try {
        const parsed = JSON.parse(existingStr);
        if (Array.isArray(parsed)) {
          const { users: migratedUsers, changed } = await hashUsersIfNeeded(parsed);
          if (changed) {
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(migratedUsers));
          }
        }
      } catch {
        const { users: hashedUsers } = await hashUsersIfNeeded(defaultDb.users as User[]);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(hashedUsers));
      }
    })();

    try {
      await usersInitPromise;
    } finally {
      usersInitPromise = null;
    }
  },

  /**
   * Initialize LocalStorage with default data from db.ts if empty or missing critical keys
   */
  initialize: async (): Promise<void> => {
    storageService.initializeSync();
    await storageService.ensureUsersEncrypted();
  },

  /**
   * Export all data to a JSON object
   */
  exportDatabase: (): FullDatabase => {
    return {
      teams: JSON.parse(localStorage.getItem(STORAGE_KEYS.TEAMS) || '[]'),
      users: JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]'),
      matches: JSON.parse(localStorage.getItem(STORAGE_KEYS.DATA) || '[]'),
      opponents: JSON.parse(localStorage.getItem(STORAGE_KEYS.OPPONENTS) || '[]'),
      seasons: JSON.parse(localStorage.getItem(STORAGE_KEYS.SEASONS) || '[]'),
      venues: JSON.parse(localStorage.getItem(STORAGE_KEYS.VENUES) || '[]'),
      players: JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAYERS) || '[]'),
      theme: (localStorage.getItem(STORAGE_KEYS.THEME) as ThemeColor) || 'emerald',
    };
  },

  /**
   * Import data from a JSON object, overwriting current state.
   * Automatically hashes any unhashed user passwords before persisting to localStorage.
   */
  importDatabase: async (db: FullDatabase): Promise<boolean> => {
    try {
      if (db.teams) localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(db.teams));
      if (db.users) {
        const { users: hashedUsers } = await hashUsersIfNeeded(db.users);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(hashedUsers));
      }
      if (db.matches) localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(db.matches));
      if (db.opponents) localStorage.setItem(STORAGE_KEYS.OPPONENTS, JSON.stringify(db.opponents));
      if (db.seasons) localStorage.setItem(STORAGE_KEYS.SEASONS, JSON.stringify(db.seasons));
      if (db.venues) localStorage.setItem(STORAGE_KEYS.VENUES, JSON.stringify(db.venues));
      if (db.players) localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(db.players));
      if (db.theme) localStorage.setItem(STORAGE_KEYS.THEME, db.theme);
      return true;
    } catch (e) {
      console.error("Import failed", e);
      return false;
    }
  }
};