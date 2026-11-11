export interface AiCitationDto {
  index: number
  reference_type: 'SECTION' | 'DOCUMENT'
  project_id: string
  application_id: string
  application_name: string
  version_id: string
  version_number: string
  section_tab: string
  document_id: string | null
  label: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: AiCitationDto[]
  isStreaming?: boolean
  timestamp: string
}

export interface ChatStreamSourcesFrame {
  type: 'sources'
  citations: AiCitationDto[]
}

export interface ChatStreamChunkFrame {
  type: 'chunk'
  text: string
}

export interface ChatStreamDoneFrame {
  type: 'done'
  used_indices?: number[]
  cached?: boolean
}

export interface ChatStreamErrorFrame {
  type: 'error'
  message: string
}

export type ChatStreamFrame =
  | ChatStreamSourcesFrame
  | ChatStreamChunkFrame
  | ChatStreamDoneFrame
  | ChatStreamErrorFrame
