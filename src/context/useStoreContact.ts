import { useContext } from 'react';
import { StoreContactContext } from './storeContact';

export function useStoreContact() {
  return useContext(StoreContactContext);
}
