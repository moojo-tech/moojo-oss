export async function executeWorkItems<A, B>(as: A[], workToDo: (a: A, i: number) => Promise<B>, concurrency: number) {
  const ret: B[] = Array.from({ length: as.length }, () => undefined as B)
  let done = 0
  const run = async () => {
    while (true) {
      if (done >= as.length) {
        return
      }

      const i = done
      ++done
      const a = as[i]
      const mapped = await workToDo(a, i)
      ret[i] = mapped
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => run()))
  return ret
}
