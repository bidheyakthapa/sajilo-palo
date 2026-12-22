'use client';

import { useState } from 'react';
import { ChooseDesk } from '@/components/staff/ChooseDesk';
import { ChoosePlace } from '@/components/staff/ChoosePlace';
import { placeOf } from '@/lib/auth/places';

/** Asks where someone works today. Payment, lab and pharmacy staff also pick a desk. */
export function ChooseWorkplace({ name, role }) {
  const [isChoosingDesk, setIsChoosingDesk] = useState(false);

  if (isChoosingDesk) {
    return <ChooseDesk place={placeOf(role)} onBack={() => setIsChoosingDesk(false)} />;
  }
  return <ChoosePlace name={name} role={role} onChooseDesk={() => setIsChoosingDesk(true)} />;
}
