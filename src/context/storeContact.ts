import { createContext } from 'react';
import { DEFAULT_WHATSAPP_NUMBER } from '../lib/whatsapp';

export type StoreContact = { whatsAppNumber: string };
export const StoreContactContext = createContext<StoreContact>({ whatsAppNumber: DEFAULT_WHATSAPP_NUMBER });
