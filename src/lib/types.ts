export type PublicRoom = {
  world?: string | null
  id: string
  code: string | null // برای اتاق خصوصی هرگز فرستاده نمی‌شود
  name: string
  player_count: number
  status: 'waiting' | 'playing'
  is_public: boolean
  max_players: number
}

export type PlayerInfo = {
  id: string
  nickname: string
  score: number
  is_me: boolean
  is_painter: boolean
  is_host: boolean
  is_active: boolean
  has_guessed: boolean
}

export type GuessItem = {
  id: number
  nickname: string
  content: string | null
  is_correct: boolean
  is_close: boolean
  points: number
}

export type RoundInfo = {
  number: number
  status: 'choosing' | 'drawing'
  painter_id: string
  next_painter_id: string | null
  solved_count: number
  needed: number
  me_guessed: boolean
  my_points: number
  choose_deadline: string | null
  ends_at: string | null
  total_seconds: number
  word_length: number | null
  total_rounds: number
  category: string | null
  hint?: string[] | null
  candidates?: string[]
  word?: string
}

export type LastResult = {
  word: string
  round: number
  painter_id: string
  painter_nickname: string | null
  solvers: { nickname: string; points: number }[]
  at: string
}

export type RoomState = {
  server_now: string
  room: {
    code: string
    name: string
    is_public: boolean
    status: 'waiting' | 'playing'
    channel_key: string
    max_players: number
    host_id: string | null
    game_over: boolean
    rounds_total: number
    categories: string[]
    allow_custom?: boolean
  }
  me: { id: string; nickname: string; score: number; is_host: boolean }
  players: PlayerInfo[]
  round: RoundInfo | null
  guesses: GuessItem[]
  last_result: LastResult | null
}

export type StrokeData = {
  sid: string
  color: string
  width: number
  pts: number[][]
}

export type WordCategory = { name: string; count: number }
