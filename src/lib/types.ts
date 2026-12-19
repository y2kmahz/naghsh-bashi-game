export type PublicRoom = {
  code: string
  name: string
  player_count: number
  status: 'waiting' | 'playing'
}

export type PlayerInfo = {
  id: string
  nickname: string
  score: number
  is_me: boolean
  is_painter: boolean
}

export type GuessItem = {
  id: number
  nickname: string
  content: string | null
  is_correct: boolean
}

export type RoundInfo = {
  number: number
  status: 'choosing' | 'drawing'
  painter_id: string
  choose_deadline: string | null
  ends_at: string | null
  total_seconds: number
  word_length: number | null
  candidates?: string[]
  word?: string
}

export type LastResult = {
  word: string
  round: number
  guesser_id: string | null
  guesser_nickname: string | null
  painter_id: string
  points: number
  at: string
}

export type RoomState = {
  server_now: string
  room: { code: string; name: string; is_public: boolean; status: 'waiting' | 'playing' }
  me: { id: string; nickname: string; score: number }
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
