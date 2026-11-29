import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Person = { id: string; name: string }

export function usePerson(email: string | undefined): Person | null {
  const [person, setPerson] = useState<Person | null>(null)

  useEffect(() => {
    if (!email) {
      setPerson(null)
      return
    }
    supabase
      .from('person')
      .select('id, name')
      .eq('email', email)
      .single()
      .then(({ data }) => setPerson(data))
  }, [email])

  return person
}
