let engaged = false

/** True once the visitor has really scrolled, tapped or pressed a key. */
export const hasEngaged = () => engaged

export const markEngaged = () => {
  engaged = true
}
