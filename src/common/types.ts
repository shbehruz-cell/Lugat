export interface ILanguage {
  id: number
  title: string
  native_title: string
  short_code: string
  is_rtl: boolean
}

export interface IDictionary {
  id: number
  title: string
  description: string | null
  is_active?: boolean
  word_count: number
  source_language_id: number
  target_language_id: number
}

export interface IPartOfSpeech {
  id: number
  title: string
  language_id: number
  short_title: string | null
  description: string | null
  position: number
}

export interface IPropertyCategory {
  id: number
  language_id: number
  title: string
  description: string | null
  is_mutually_exclusive: boolean
  position: number
}

export interface IProperty {
  id: number
  categoryId: number
  value: string
  description: string | null
  position: number
}

export interface IWord {
  id: number
  value: string
  normalized_value: string
  part_of_speech_id: number
  dictionary_id: number
}

export interface IMeaning {
  id: number
  word_id: number
  value: string
  short_value: string | null
  normalized_value: string | null
  cefr_level: string | null
  notes: string | null
  position: number
}

export interface IExample {
  id: number
  meaning_id: number
  value: string
  usage: string
}

export interface IPronunciation {
  id: number
  word_id: number
  value: string
  audio: string | null
  category_id: number
}

export interface IPronunciationCategory {
  id: number
  language_id: number
  title: string
  description: string | null
  position: number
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

export interface IAdminData {
  dictionaries: IDictionary[]
  languages: ILanguage[]
  words: IWord[]
  meanings: IMeaning[]
  examples: IExample[]
  pronunciations: IPronunciation[]
}

export interface IAdminContext extends IAdminData {
  isCreating: boolean
  setCreating: (isCreating: boolean) => void
}
