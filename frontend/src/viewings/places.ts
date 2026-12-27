import { Clapperboard, MapPin, MonitorPlay, Tv, type LucideIcon } from 'lucide-react'
import type { Place, ViewingInput } from '../api/types'

interface PlaceArt {
  place: Place
  label: string
  Icon: LucideIcon
}

export const PLACES: PlaceArt[] = [
  { place: 'cinema', label: 'Cinema', Icon: Clapperboard },
  { place: 'streaming', label: 'Streaming', Icon: MonitorPlay },
  { place: 'tv', label: 'TV', Icon: Tv },
  { place: 'other', label: 'Outro lugar', Icon: MapPin },
]

export const placeArt = (place: Place) => PLACES.find((item) => item.place === place)!

/** As mais comuns no Brasil. Qualquer outra a pessoa digita. */
export const PLATFORMS = [
  'Netflix',
  'Prime Video',
  'Disney+',
  'HBO Max',
  'Globoplay',
  'Apple TV',
  'Paramount+',
  'MUBI',
]

/** Onde foi, numa palavra: a plataforma já diz que foi por streaming. */
export const whereText = ({ place, platform }: Pick<ViewingInput, 'place' | 'platform'>) =>
  platform ?? placeArt(place).label
