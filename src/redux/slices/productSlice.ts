import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { isValidMongoObjectId } from '../../utils/secureStorage';

export interface ProductState {
    productId: string | null;
    supplierId: string | null;
}

const initialState: ProductState = {
    productId: null,
    supplierId: null,
};

export const productSlice = createSlice({
    name: 'product',
    initialState,
    reducers: {
        setProductId: (state, action: PayloadAction<string | null>) => {
            state.productId = isValidMongoObjectId(action.payload)
                ? action.payload
                : null;
        },
        clearProductId: (state) => {
            state.productId = null;
        },
        setSupplierId: (state, action: PayloadAction<string | null>) => {
            state.supplierId = isValidMongoObjectId(action.payload)
                ? action.payload
                : null;
        },
        clearSupplierId: (state) => {
            state.supplierId = null;
        },
    },
});

export const {
    setProductId,
    clearProductId,
    setSupplierId,
    clearSupplierId,
} = productSlice.actions;
export default productSlice.reducer;