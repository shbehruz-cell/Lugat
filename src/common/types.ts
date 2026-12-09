export interface IDictionary {
  id: number
  title: string
  is_active?: boolean
  word_count: number
  source_language_id: number
}

export interface IPartOfSpeech {
  id: number
  title: string
}

export interface IWord {
  id: number
  value: string
  part_of_speech_id: number
  dictionary_id: number
}

export interface IMeaning {
  id: number
  value: string
  short_value: string | null
  cefr_level: string | null
  notes: string | null
  position: number
}

export interface IExample {
  id: number
  value: string
  usage: string
}

export interface IPronunciation {
  id: number
  value: string
  audio: string | null
  category_id: number
}

export interface IPronunciationCategory {
  id: number
  title: string
}

export interface IPropertyCategoryItem {
  property_category_id: number
  property_category: {title: string}
}

export interface IWordListCategory {
  id: number
  title: string
}

export interface IWordList {
  id: number
  title: string
  description: string | null
  category_id: number | null
  category: IWordListCategory | null
  _count: {items: number}
}

export interface IWordListItem {
  word_id: number
  word: IWord & {
    part_of_speech: IPartOfSpeech
    meanings: IMeaning[]
  }
}
