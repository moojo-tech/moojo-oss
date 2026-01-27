export class Sets {
  static union<T>(a: Iterable<T>, b: Iterable<T>): Set<T> {
    return new Set([...a, ...b])
  }
  static diff<T>(a: Iterable<T>, b: Iterable<T>): Set<T> {
    const setB = new Set(b)
    return new Set([...a].filter(elemA => !setB.has(elemA)))
  }
  static symmetricDiff<T>(a: Iterable<T>, b: Iterable<T>): Set<T> {
    return Sets.union(Sets.diff(a, b), Sets.diff(b, a))
  }
}
