import type { SavedPageEntry } from './messages'
import { isStarred } from './Star'

/**
 * Where a page is listed. Inbox is what still has to be decided about: a page leaves it when it is read to the end
 * (读完), starred (★: to be read again and again) or archived (归档: read, still of use). ★ also lists the finished
 * and archived ones that have a star.
 */
export type View = 'inbox' | 'done' | 'star' | 'archive'

export function byPlace(pages: SavedPageEntry[], finished: (p: SavedPageEntry) => boolean): Record<View, SavedPageEntry[]> {
  const live = pages.filter((p) => !p.archived)
  return {
    inbox: live.filter((p) => !finished(p) && !isStarred(p)),
    done: live.filter(finished),
    star: pages.filter(isStarred),
    archive: pages.filter((p) => p.archived),
  }
}
export const countPlaces = (places: Record<View, SavedPageEntry[]>): Record<View, number> =>
  ({ inbox: places.inbox.length, done: places.done.length, star: places.star.length, archive: places.archive.length })
