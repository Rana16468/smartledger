import { combineReducers, configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import authReducer from './slices/authSlice';
import { baseApi } from './api/baseApi';
import { crudReducers, loadPersistedAppState, persistAppState, ui } from './appState';
import productReducer, {
  clearProductId,
  clearSupplierId,
  setProductId,
  setSupplierId,
} from './slices/productSlice';
import {
  isValidMongoObjectId,
  removeEncryptedItem,
  setEncryptedItem,
} from '../utils/secureStorage';

const productStorageMiddleware = createListenerMiddleware();

productStorageMiddleware.startListening({
  actionCreator: setProductId,
  effect: async ({ payload }) => {
    if (isValidMongoObjectId(payload)) {
      await setEncryptedItem('productId', payload);
    } else {
      removeEncryptedItem('productId');
    }
  },
});

productStorageMiddleware.startListening({
  actionCreator: clearProductId,
  effect: () => removeEncryptedItem('productId'),
});

productStorageMiddleware.startListening({
  actionCreator: setSupplierId,
  effect: async ({ payload }) => {
    if (isValidMongoObjectId(payload)) {
      await setEncryptedItem('supplierId', payload);
    } else {
      removeEncryptedItem('supplierId');
    }
  },
});

productStorageMiddleware.startListening({
  actionCreator: clearSupplierId,
  effect: () => removeEncryptedItem('supplierId'),
});

const reducer = combineReducers({
  auth: authReducer,
  [baseApi.reducerPath]: baseApi.reducer,
  ui: ui.reducer,
  product: productReducer,
  ...crudReducers,
})

export const store = configureStore({
  reducer,
  preloadedState: loadPersistedAppState(),
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(baseApi.middleware, productStorageMiddleware.middleware),
});

setupListeners(store.dispatch);

store.subscribe(() => {
  persistAppState(store.getState())
})

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;