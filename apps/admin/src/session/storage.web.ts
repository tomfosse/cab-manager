function store() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export const storage = {
  async read(key: string) {
    try {
      return store()?.getItem(key) ?? null
    } catch {
      return null
    }
  },
  async write(key: string, value: string) {
    try {
      store()?.setItem(key, value)
    } catch {
      return
    }
  },
  async remove(key: string) {
    try {
      store()?.removeItem(key)
    } catch {
      return
    }
  },
}
