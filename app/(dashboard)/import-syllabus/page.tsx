import { redirect } from 'next/navigation'

export default function ImportSyllabusRedirectPage() {
  redirect('/settings?tab=syllabus')
}
