import { User, UserRole, STORAGE_KEYS, Team } from '../types';
import { hashPassword, isPasswordHashed, verifyPassword } from './crypto';
import { storageService } from './storage';

// Helper to simulate delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Never persist password (or password hash) in the active session cache
const sanitizeUserForSession = (user: User): User => {
  const { password: _removed, ...safeUser } = user;
  return safeUser as User;
};

export const authService = {
  // Get all users from storage
  getUsers: (): User[] => {
    const usersStr = localStorage.getItem(STORAGE_KEYS.USERS);
    return usersStr ? JSON.parse(usersStr) : [];
  },

  // Save users to storage
  saveUsers: (users: User[]) => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  },

  // Register a new user
  register: async (username: string, password: string, name: string, role: UserRole): Promise<{ success: boolean; message?: string; user?: User }> => {
    await delay(500);
    await storageService.ensureUsersEncrypted();
    const users = authService.getUsers();
    
    if (users.find(u => u.username === username)) {
      return { success: false, message: '用户名已存在' };
    }

    // Auto-assign to the first available team
    const teamsStr = localStorage.getItem(STORAGE_KEYS.TEAMS);
    const teams: Team[] = teamsStr ? JSON.parse(teamsStr) : [];
    const defaultTeamId = teams.length > 0 ? teams[0].id : 'team-default-001';

    const hashedPassword = await hashPassword(password);

    const newUser: User = {
      id: Date.now().toString(),
      username,
      password: hashedPassword,
      name,
      role,
      teamIds: [defaultTeamId]
    };

    users.push(newUser);
    authService.saveUsers(users);
    
    // Auto login after register (store sanitized user without password in session)
    const sessionUser = sanitizeUserForSession(newUser);
    localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(sessionUser));
    return { success: true, user: sessionUser };
  },

  // Create User (Admin Action)
  createUser: async (user: User): Promise<{ success: boolean; message?: string }> => {
    await delay(300);
    await storageService.ensureUsersEncrypted();
    const users = authService.getUsers();
    if (users.find(u => u.username === user.username)) {
      return { success: false, message: '用户名已存在' };
    }

    const passwordToStore = user.password && !isPasswordHashed(user.password)
      ? await hashPassword(user.password)
      : user.password;

    users.push({ ...user, password: passwordToStore });
    authService.saveUsers(users);
    return { success: true };
  },

  // Login
  login: async (username: string, password: string): Promise<{ success: boolean; message?: string; user?: User }> => {
    await delay(500);
    await storageService.ensureUsersEncrypted();
    const users = authService.getUsers();
    const userIndex = users.findIndex(u => u.username === username);

    if (userIndex === -1) {
      return { success: false, message: '用户名或密码错误' };
    }

    const user = users[userIndex];
    const isValid = await verifyPassword(password, user.password || '');

    if (isValid) {
      // Upgrade legacy plaintext password if encountered
      if (user.password && !isPasswordHashed(user.password)) {
        users[userIndex] = { ...user, password: await hashPassword(password) };
        authService.saveUsers(users);
      }

      const sessionUser = sanitizeUserForSession(users[userIndex]);
      localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(sessionUser));
      return { success: true, user: sessionUser };
    }

    return { success: false, message: '用户名或密码错误' };
  },

  // Logout
  logout: () => {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
  },

  // Check current session
  getCurrentUser: (): User | null => {
    const sessionStr = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
    if (!sessionStr) return null;
    try {
      const parsed = JSON.parse(sessionStr) as User;
      if (parsed && 'password' in parsed) {
        const sanitized = sanitizeUserForSession(parsed);
        localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(sanitized));
        return sanitized;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  // --- Management Methods ---
  
  updateUser: async (updatedUser: User): Promise<boolean> => {
    await delay(300);
    await storageService.ensureUsersEncrypted();
    const users = authService.getUsers();
    const index = users.findIndex(u => u.id === updatedUser.id);
    
    if (index !== -1) {
      const existingUser = users[index];
      let passwordToStore = existingUser.password;

      if (updatedUser.password && updatedUser.password.trim() !== '') {
        passwordToStore = isPasswordHashed(updatedUser.password)
          ? updatedUser.password
          : await hashPassword(updatedUser.password);
      }

      const finalUser: User = {
        ...updatedUser,
        password: passwordToStore
      };

      users[index] = finalUser;
      authService.saveUsers(users);
      
      // If updating current user, update session too (without password)
      const currentUser = authService.getCurrentUser();
      if (currentUser && currentUser.id === finalUser.id) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(sanitizeUserForSession(finalUser)));
      }
      return true;
    }
    return false;
  },

  deleteUser: async (userId: string): Promise<boolean> => {
    await delay(300);
    let users = authService.getUsers();
    const initialLength = users.length;
    users = users.filter(u => u.id !== userId);
    
    if (users.length !== initialLength) {
      authService.saveUsers(users);
      return true;
    }
    return false;
  }
};
