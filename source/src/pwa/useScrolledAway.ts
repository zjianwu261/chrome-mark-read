import { useEffect, useState } from 'react'

/** True while moving down the page; false again on moving up, near the top and at the end. For bars that make room for the text. */
export function useScrolledAway() {
  const [away, setAway] = useState(false)
  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      const atEnd = y + innerHeight >= document.documentElement.scrollHeight - 40
      if (atEnd || y < 60) setAway(false)
      else if (Math.abs(y - last) > 8) setAway(y > last)
      else return // keep adding up: a slow scroll counts too
      last = y
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  return away
}

/** Style of a top bar that slides out of the screen. */
export const slideUp = (hidden: boolean) => ({ transform: hidden ? 'translateY(-100%)' : undefined, transition: 'transform .25s ease' })
