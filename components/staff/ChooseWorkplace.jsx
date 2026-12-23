'use client';

import { useEffect, useState } from 'react';
import { ChooseDesk } from '@/components/staff/ChooseDesk';
import { ChoosePlace } from '@/components/staff/ChoosePlace';
import { forgetNotes } from '@/components/staff/doctor/savedNotes';
import { placeOf } from '@/lib/auth/places';

/** Asks where someone works today. Payment, lab and pharmacy staff also pick a desk. */
export function ChooseWorkplace({ name, role }) {
  const [isChoosingDesk, setIsChoosingDesk] = useState(false);

  // Someone else may have signed in on this tab. A doctor's own screen clears what is not theirs.
  useEffect(() => {
    if (role !== 'doctor') forgetNotes();
  }, [role]);

  if (isChoosingDesk) {
    return <ChooseDesk place={placeOf(role)} onBack={() => setIsChoosingDesk(false)} />;
  }
  return <ChoosePlace name={name} role={role} onChooseDesk={() => setIsChoosingDesk(true)} />;
}
