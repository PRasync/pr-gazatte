import InsidePage, { insideMeta } from '@/components/InsidePage'
import PhotoGallery from '@/components/photos/PhotoGallery'

export const metadata = insideMeta(
  '/photos',
  'Photos by Prasanna Rajendran',
  'Photos by Prasanna Rajendran, sorted by category: doors and windows, close-ups, minimal, nature and patterns. Most were taken on a phone.',
)

export default function Page() {
  return (
    <InsidePage from="skyline">
      <PhotoGallery />
    </InsidePage>
  )
}
