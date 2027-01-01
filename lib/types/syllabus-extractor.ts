export type SubjectType = 'theory' | 'lab'
export type DifficultyLevel = 'easy' | 'medium' | 'hard'
export type PriorityLevel = 'low' | 'medium' | 'high'

export type SupportedSubjectIcon =
  | 'BookOpen'
  | 'Calculator'
  | 'Cpu'
  | 'Binary'
  | 'Gauge'
  | 'FlaskConical'
  | 'Microscope'
  | 'Zap'

export interface ExtractedTopic {
  name: string
  difficulty: DifficultyLevel
  priority: PriorityLevel
  selected: boolean
}

export interface ExtractedUnit {
  name: string
  order_index: number
  topics: ExtractedTopic[]
}

export interface ExtractedSubject {
  name: string
  code: string
  color: string
  icon: SupportedSubjectIcon
  subject_type: SubjectType
  selected: boolean
  units: ExtractedUnit[]
}

export interface ExtractedSyllabusResponse {
  subjects: ExtractedSubject[]
}
