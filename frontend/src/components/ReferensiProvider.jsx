// Menyediakan data referensi hasil GET /api/referensi ke seluruh pohon komponen.
import { useMemo } from 'react';
import { ReferensiContext, lengkapiReferensi } from '../lib/referensi.js';

export default function ReferensiProvider({ nilai, children }) {
  const value = useMemo(() => lengkapiReferensi(nilai), [nilai]);
  return <ReferensiContext.Provider value={value}>{children}</ReferensiContext.Provider>;
}
