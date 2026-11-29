import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Person = { id: string; name: string; email: string }

export const TRIP_MEMBERS = [
  { name: 'Noé', email: 'noe.demai@edu.escp.eu' },
  { name: 'Hugo', email: 'hugo.meyrand@edu.escp.eu' },
] as const

export function usePerson(email: string | undefined): Person | null {
  const [person, setPerson] = useState<Person | null>(null)

  useEffect(() => {
    if (!email) {
      setPerson(null)
      return
    }
    supabase
      .from('person')
      .select('id, name, email')
      .eq('email', email)
      .single()
      .then(({ data }) => setPerson(data))
  }, [email])

  return person
}

export function useAllPersons(): Person[] {
  const [persons, setPersons] = useState<Person[]>([])

  useEffect(() => {
    supabase
      .from('person')
      .select('id, name, email')
      .then(({ data }) => setPersons(data ?? []))
  }, [])

  return persons
}
