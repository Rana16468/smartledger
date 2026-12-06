

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { getToken, TOKEN_NAME, tokenVarified } from '../../components/utils/LocalStore';

export interface User {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  photo?: string | null;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

const getInitialState = (): AuthState => {
  const token = getToken(TOKEN_NAME);
  if (token) {
    const decodedUser = tokenVarified(TOKEN_NAME);

    if (decodedUser) {
      return {
        token,
        user: decodedUser,
        isAuthenticated: true,
      };
    }
  }
  return {
    user: null,
    token: null,
    isAuthenticated: false,
  };
};

const initialState: AuthState = getInitialState();

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: User; token: string }>
    ) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
    },
    
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;